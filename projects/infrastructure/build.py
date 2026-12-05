"""Build the static site, review exports and portable source distribution offline."""
import argparse
import csv
import io
import json
import sqlite3
import sys
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from pipeline import ROOT, create_database, records
from reports import defence, memo_markdown

SLUG = "digital-infrastructure-investment-pipeline"
SOURCES = ("README.md", ".gitignore", "build.py", "pipeline.py", "query.py", "valuation.py", "reports.py")
SOURCE_DIRS = (("data","*.csv"), ("sql","*.sql"), ("web","*"), ("tests","test_*.py"))


def source_files():
    paths = [ROOT / name for name in SOURCES]
    for directory, pattern in SOURCE_DIRS:
        paths.extend(p for p in (ROOT / directory).glob(pattern) if p.is_file())
    return {p.relative_to(ROOT).as_posix(): p.read_text(encoding="utf-8").encode() for p in sorted(paths)}


def archive(files):
    buffer = io.BytesIO()
    with ZipFile(buffer, "w", compression=ZIP_DEFLATED) as out:
        for name, content in sorted(files.items()):
            info = ZipInfo(SLUG + "/" + name, (2020, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            info.compress_type = ZIP_DEFLATED
            out.writestr(info, content)
    return buffer.getvalue()


def csv_bytes(rows):
    buffer = io.StringIO(newline="")
    writer = csv.DictWriter(buffer, fieldnames=list(rows[0]), lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    return buffer.getvalue().encode("utf-8")


def generate(db):
    payload = {
        "snapshot": records(db,"SELECT * FROM snapshot")[0],
        "projects": records(db,"SELECT * FROM pipeline_register ORDER BY title"),
        "sources": records(db,"SELECT * FROM sources ORDER BY publisher,title"),
        "actors": records(db,"SELECT * FROM actor_map ORDER BY organisation,title"),
        "routes": records(db,"SELECT * FROM routes ORDER BY organisation"),
        "memos": records(db,"SELECT * FROM memos ORDER BY rowid"),
        "facts": records(db,"SELECT * FROM facts ORDER BY rowid"),
        "assumptions": records(db,"SELECT * FROM assumptions ORDER BY rowid"),
        "valuations": records(db,"SELECT * FROM valuations ORDER BY memo_id,scenario,delay_years,fx_shock"),
        "ratios": records(db,"SELECT * FROM reference_ratios"),
    }
    flows = records(db,"SELECT * FROM cash_flows ORDER BY memo_id,scenario,delay_years,fx_shock,year")
    # Group by scenario to deliver exactly the same annual rows to the browser and CSV.
    series = {}
    measures = ("year","benefit_cr","operating_cost_cr","investment_cr","working_capital_cr","net_cr","present_cr")
    for row in flows:
        key = "|".join(str(row[c]) for c in ("memo_id","scenario","delay_years","fx_shock"))
        series.setdefault(key, []).append([round(row[c],8) for c in measures])
    payload["flows"] = series
    payload["flowColumns"] = measures
    code = source_files()
    outputs = {name:code["web/"+name] for name in ("index.html","app.js","style.css")}
    outputs[".nojekyll"] = b""
    outputs["research.js"] = ("window.RESEARCH = " + json.dumps(payload,ensure_ascii=False,allow_nan=False,
                              separators=(",",":")) + ";\n").encode()
    outputs["pipeline.csv"] = csv_bytes([r for r in payload["projects"] if r["category"]=="Pipeline"])
    outputs["valuations.csv"] = csv_bytes(payload["valuations"])
    outputs["cashflows.csv"] = csv_bytes(flows)
    outputs["sources.csv"] = csv_bytes(payload["sources"])
    outputs["defensa.html"] = defence(db).encode()
    for memo in payload["memos"]:
        outputs["memos/"+memo["memo_id"]+".md"] = memo_markdown(db,memo).encode()
    for name in ("valuation.py","pipeline.py","query.py","sql/schema.sql","sql/analysis.sql"):
        outputs["code/"+name] = code[name]
    with tempfile.TemporaryDirectory(dir=ROOT/".build") as tmp:
        path = Path(tmp)/"research.sqlite"
        copy = sqlite3.connect(path)
        db.backup(copy)
        copy.close()
        outputs["research.sqlite"] = path.read_bytes()
    # Avoid the self-referential ZIP problem. Each archive includes complete sources.
    # The larger distribution additionally bundles the ready-to-upload docs download.
    packaged = {**code, **{"docs/"+k:v for k,v in outputs.items()}}
    docs = {**outputs, "source.zip":archive(packaged)}
    hosted = {**outputs,"source.zip":archive({**packaged,"docs/source.zip":docs["source.zip"]})}
    return docs, hosted


def write_or_check(folder, outputs, check):
    failed = []
    for name, content in outputs.items():
        target = folder / name
        if check:
            if not target.is_file() or target.read_bytes() != content:
                failed.append(str(target.relative_to(ROOT)))
        else:
            target.parent.mkdir(parents=True,exist_ok=True)
            if not target.is_file() or target.read_bytes() != content:
                target.write_bytes(content)
    return failed


def build(check=False):
    (ROOT/".build").mkdir(exist_ok=True)
    db = create_database()
    try:
        docs, hosted = generate(db)
    finally:
        db.close()
    misses = write_or_check(ROOT/"docs",docs,check)
    # A GitHub-ready export contains docs/. Regenerate dist/ when building for Sites.
    if not check or (ROOT/"dist").exists():
        misses.extend(write_or_check(ROOT/"dist",hosted,check))
    if misses:
        print("Regenerate these files with python build.py:\n" + "\n".join(misses),file=sys.stderr)
        return 1
    print(("Verified" if check else "Built") + f" {len(docs)} public files. Source ZIP {len(hosted['source.zip']):,} bytes.")
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check",action="store_true",help="Check published outputs against inputs without rewriting them")
    sys.exit(build(parser.parse_args().check))
