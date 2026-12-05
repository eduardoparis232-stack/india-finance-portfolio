"""Build the static publication, SQLite release and portable GitHub package offline."""
import argparse
import io
import json
import sqlite3
import sys
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from research import MODEL_DIR, ROOT, create_database, csv_rows, records
from walkthrough import render

SLUG="ai-financial-risk-inclusion-lab"
SOURCE_FOLDERS=("web","sql","data","evidence","model","tests")
SOURCE_NAMES=("README.md","NOTICE.md",".gitattributes",".gitignore","requirements.txt")


def files():
    paths=list(ROOT.glob("*.py"))+[ROOT/n for n in SOURCE_NAMES]
    for folder in SOURCE_FOLDERS:
        paths.extend(p for p in (ROOT/folder).rglob("*") if p.is_file()
                     and "__pycache__" not in p.parts and not p.name.startswith("."))
    return {p.relative_to(ROOT).as_posix():p.read_bytes() for p in sorted(paths) if p.is_file()}


def model_metrics():
    rows=csv_rows(MODEL_DIR/"model_metrics.csv")
    def value(r,*names):
        for name in names:
            if name in r and r[name]!="": return float(r[name])
        raise KeyError(names)
    return [dict(model=r["model"],split=r["split"],auc=value(r,"auc","roc_auc","auc_roc"),
                ap=value(r,"average_precision","ap","pr_auc"),brier=value(r,"brier","brier_score"))
            for r in rows if r["split"] in ("validation","test") and r["model"] in ("logistic","boosting")]


def archive(contents):
    buf=io.BytesIO()
    with ZipFile(buf,"w") as out:
        for name,body in sorted(contents.items()):
            item=ZipInfo(SLUG+"/"+name,(2026,12,1,0,0,0))
            item.create_system=3
            item.compress_type=ZIP_DEFLATED
            item.external_attr=0o100644 << 16
            out.writestr(item,body)
    return buf.getvalue()


def generate(db):
    mapping={"sectors":"sector_snapshot","companies":"companies","bands":"pd_bands",
             "sources":"sources","inclusion":"inclusion","micro":"microcredit","providers":"providers",
             "forecasts":"forecasts","lenderForecasts":"lender_forecasts","bins":"score_bins"}
    payload={key:records(db,f"SELECT * FROM {table}") for key,table in mapping.items()}
    payload["books"]=json.loads((ROOT/"data/portfolios.json").read_text(encoding="utf-8"))
    payload["modelMetrics"]=model_metrics()
    payload["drivers"]=[{"feature":r["feature"],"coefficient":float(r["logistic_coefficient"]),
                        "gain":float(r["boost_gain_pct"])} for r in csv_rows(MODEL_DIR/"model_drivers.csv")]
    notes=MODEL_DIR/"web_notes.json"
    if notes.exists():payload.update(json.loads(notes.read_text(encoding="utf-8")))
    source=files()
    page={p.name:p.read_bytes() for p in (ROOT/"web").iterdir() if p.is_file()}
    page["data.js"]=("window.LAB="+json.dumps(payload,separators=(",",":"),ensure_ascii=False,allow_nan=False)+";\n").encode()
    page["defensa.html"]=render(db,payload["modelMetrics"]).encode()
    for name in ("sources","companies","sectors","pd_bands","inclusion","microcredit"):
        page[name+".csv"]=source["data/"+name+".csv"]
    page["model_metrics.csv"]=(MODEL_DIR/"model_metrics.csv").read_bytes()
    page[".nojekyll"]=b""
    with tempfile.TemporaryDirectory(dir=ROOT/".build") as tmp:
        path=Path(tmp)/"research.sqlite"
        target=sqlite3.connect(path)
        db.backup(target)
        target.close()
        page["research.sqlite"]=path.read_bytes()
    packaged={**source,**{"docs/"+n:v for n,v in page.items()}}
    # Self-contained GitHub Pages works directly from docs/. Avoid recursively zipping the archive.
    docs={**page,"source.zip":archive(packaged)}
    public={**page,"source.zip":archive({**packaged,"docs/source.zip":docs["source.zip"]})}
    return docs,public


def write_outputs(folder,outputs,check):
    stale=[]
    for name,content in outputs.items():
        path=folder/name
        if not path.is_file() or path.read_bytes()!=content:
            if check:stale.append(path.relative_to(ROOT).as_posix())
            else:
                path.parent.mkdir(parents=True,exist_ok=True)
                path.write_bytes(content)
    return stale


def build(check=False):
    (ROOT/".build").mkdir(exist_ok=True)
    db=create_database()
    try: docs,hosted=generate(db)
    finally: db.close()
    stale=write_outputs(ROOT/"docs",docs,check)
    if not check or (ROOT/"dist").exists():stale+=write_outputs(ROOT/"dist",hosted,check)
    if stale:
        print("Regenerate with python build.py: "+", ".join(stale),file=sys.stderr)
        return 1
    print(("Verified" if check else "Built")+f" {len(docs)} public files; source ZIP {len(hosted['source.zip']):,} bytes.")
    return 0


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check",action="store_true")
    sys.exit(build(parser.parse_args().check))
