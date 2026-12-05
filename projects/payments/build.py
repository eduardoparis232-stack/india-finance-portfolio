"""Load the published data snapshot and build the dashboard."""

import argparse
import csv
import json
import re
import sqlite3
import sys
from calendar import monthrange
from contextlib import closing
from datetime import date
from decimal import Decimal, InvalidOperation
from io import BytesIO
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import urlsplit
from zipfile import ZipFile, ZipInfo

from site_report import render_code, render_dashboard


ROOT = Path(__file__).resolve().parent
RELEASE = "0.2.0"
SOURCE_FIELDS = ("source_id", "organization", "title", "url", "checked_on")
SERIES_FIELDS = (
    "series_id", "short_label", "scope_label", "description", "source_id",
    "source_locator", "reported_unit", "unit_multiplier",
)
ENTITY_FIELDS = ("entity_id", "name", "region", "theme", "role", "evidence", "source_id")
SCENARIO_FIELDS = (
    "scenario", "position", "payments_per_month", "exception_share",
    "minutes_per_exception", "hourly_cost_eur", "automation_share",
    "setup_eur", "monthly_operating_cost_eur",
)
CHECKOUT_FIELDS = (
    "scenario", "position", "sessions", "lift", "basket_eur", "margin_share",
    "fee_per_incremental_sale_eur", "setup_eur", "monthly_cost_eur",
)
CONSENT_FIELDS = (
    "scenario", "position", "applications", "usable_share", "minutes_saved",
    "hourly_eur", "setup_eur", "monthly_cost_eur",
)
CASE_FIELDS = ("case_id", "title", "buyer", "question", "evidence", "source_id", "decision", "units")


def read_csv(path, columns):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        if tuple(reader.fieldnames or ()) != columns:
            raise ValueError(f"{path.name}: expected columns {', '.join(columns)}")
        for row in reader:
            if None in row or any(not (value or "").strip() for value in row.values()):
                raise ValueError(f"{path.name}:{reader.line_num}: missing or extra field")
            yield {key: value.strip() for key, value in row.items()}


def insert_rows(db, table, columns, rows):
    # Table and column identifiers come from this module. Data are bound parameters.
    placeholders = ", ".join("?" for _ in columns)
    statement = f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({placeholders})"
    try:
        db.executemany(statement, (tuple(row[col] for col in columns) for row in rows))
    except sqlite3.IntegrityError as exc:
        raise ValueError(f"{table}.csv: {exc}") from exc


def as_month(value):
    if not re.fullmatch(r"[0-9]{4}-[0-9]{2}", value):
        raise ValueError(f"Expected a calendar month YYYY-MM, received {value!r}")
    try:
        return date.fromisoformat(f"{value}-01")
    except ValueError as exc:
        raise ValueError(f"Invalid calendar month {value!r}") from exc


def decimal_field(value, field):
    if not re.fullmatch(r"[0-9]+(?:\.[0-9]+)?", value):
        raise ValueError(f"{field}: expected a non-negative decimal, received {value!r}")
    return Decimal(value)


def load_assumptions(db, data, table, fields):
    rows = list(read_csv(data / f"{table}.csv", fields))
    for row in rows:
        for key in fields[1:3]:
            row[key] = int(row[key])
        for key in fields[3:]:
            amount = decimal_field(row[key], key)
            if amount > Decimal("1000000000000"):
                raise ValueError(f"{key}: scenario assumption out of supported range")
            row[key] = float(amount)
    insert_rows(db, table, fields, rows)


def load_database(db, root=ROOT):
    db.row_factory = sqlite3.Row
    data = root / "data"
    db.executescript((root / "sql" / "schema.sql").read_text(encoding="utf-8"))

    with db:
        sources = list(read_csv(data / "sources.csv", SOURCE_FIELDS))
        for source in sources:
            url = urlsplit(source["url"])
            if url.scheme != "https" or not url.hostname or url.username or url.password:
                raise ValueError(f"Invalid HTTPS source URL for {source['source_id']}")
            checked = date.fromisoformat(source["checked_on"])
            if checked.isoformat() != source["checked_on"]:
                raise ValueError(f"Use YYYY-MM-DD for {source['source_id']}")
        insert_rows(db, "sources", SOURCE_FIELDS, sources)

        series_rows = list(read_csv(data / "series.csv", SERIES_FIELDS))
        for row in series_rows:
            row["unit_multiplier"] = int(row["unit_multiplier"])
        insert_rows(db, "series", SERIES_FIELDS, series_rows)
        series = {row["series_id"]: row for row in series_rows}

        observations = []
        source_dates = {row["source_id"]: row["checked_on"] for row in sources}
        for row in read_csv(data / "observations.csv", ("series_id", "month", "reported_volume")):
            definition = series.get(row["series_id"])
            if definition is None:
                raise ValueError(f"Unknown series {row['series_id']!r} in observations.csv")
            period = as_month(row["month"])
            last_day = period.replace(day=monthrange(period.year, period.month)[1])
            if last_day > date.fromisoformat(source_dates[definition["source_id"]]):
                raise ValueError(f"{row['series_id']}: the monthly observation was still incomplete at the source check")
            raw = decimal_field(row["reported_volume"], "reported_volume")
            count = raw * definition["unit_multiplier"]
            if count <= 0 or count != count.to_integral_value():
                raise ValueError(f"{row['series_id']} {row['month']}: invalid transaction count")
            observations.append({**row, "transactions": int(count)})
        insert_rows(
            db, "observations", ("series_id", "month", "reported_volume", "transactions"),
            observations,
        )

        insert_rows(db, "entities", ENTITY_FIELDS, read_csv(data / "entities.csv", ENTITY_FIELDS))

        insert_rows(db, "cases", CASE_FIELDS, read_csv(data / "cases.csv", CASE_FIELDS))
        load_assumptions(db, data, "scenarios", SCENARIO_FIELDS)
        load_assumptions(db, data, "checkout_scenarios", CHECKOUT_FIELDS)
        load_assumptions(db, data, "consent_scenarios", CONSENT_FIELDS)

    db.executescript((root / "sql" / "analysis.sql").read_text(encoding="utf-8"))
    validate_months(db)
    for case in db.execute("SELECT case_id FROM cases"):
        names = {row[0] for row in db.execute(
            "SELECT scenario FROM opportunity_economics WHERE case_id = ?", (case[0],)
        )}
        if names != {"Base", "Conservative", "Upside"}:
            raise ValueError(f"{case[0]}: expected all three economic scenarios")


def validate_months(db):
    reference = None
    for definition in db.execute("SELECT series_id FROM series ORDER BY series_id"):
        series_id = definition["series_id"]
        months = [
            as_month(row["month"])
            for row in db.execute(
                "SELECT month FROM observations WHERE series_id = ? ORDER BY month", (series_id,)
            )
        ]
        if not months:
            raise ValueError(f"{series_id}: at least one month is required")
        keys = [month.year * 12 + month.month for month in months]
        if any(right - left != 1 for left, right in zip(keys, keys[1:])):
            raise ValueError(f"{series_id}: the monthly series has gaps")
        if reference is None:
            reference = months
        elif reference != months:
            raise ValueError(f"{series_id}: series must cover identical calendar months")
    if reference is None:
        raise ValueError("No payment series found")


def extract(db):
    monthly = [dict(row) for row in db.execute(
        "SELECT * FROM monthly_activity ORDER BY series_id, month"
    )]
    return {
        "release": RELEASE,
        "series": [dict(row) for row in db.execute(
            "SELECT * FROM series ORDER BY CASE WHEN series_id = 'upi' THEN 0 ELSE 1 END, series_id"
        )],
        "first_month": min(row["month"] for row in monthly),
        "last_month": max(row["month"] for row in monthly),
        "monthly": monthly,
        "quarterly": [dict(row) for row in db.execute(
            "SELECT * FROM quarterly_activity ORDER BY series_id, year, quarter"
        )],
        "quarterly_changes": [dict(row) for row in db.execute(
            "SELECT * FROM quarterly_change ORDER BY series_id, year, quarter"
        )],
        "entities": [dict(row) for row in db.execute(
            "SELECT * FROM entity_directory ORDER BY region, theme, name"
        )],
        "scenarios": [dict(row) for row in db.execute("SELECT * FROM pilot_economics ORDER BY position")],
        "cases": [dict(row) for row in db.execute("SELECT * FROM cases ORDER BY rowid")],
        "economics": [dict(row) for row in db.execute(
            "SELECT * FROM opportunity_economics ORDER BY case_id, position"
        )],
        "assumptions": {
            case_id: {row["scenario"]: dict(row) for row in db.execute(f"SELECT * FROM {table}")}
            for case_id, table in (("reconciliation", "scenarios"), ("checkout", "checkout_scenarios"),
                                   ("consent", "consent_scenarios"))
        },
        "sources": {
            row["source_id"]: dict(row)
            for row in db.execute("SELECT * FROM sources ORDER BY source_id")
        },
    }


def atomic_write(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as staging:
        temporary_path = Path(staging.name)
        staging.write(content)
    try:
        temporary_path.replace(path)
    finally:
        temporary_path.unlink(missing_ok=True)


def export_database(db, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as staging:
        temporary_path = Path(staging.name)
    try:
        with closing(sqlite3.connect(temporary_path)) as destination:
            db.backup(destination)
        temporary_path.replace(path)
    finally:
        temporary_path.unlink(missing_ok=True)


def project_archive(members, prefix=""):
    buffer = BytesIO()
    with ZipFile(buffer, "w") as archive:
        for name, content in sorted(members.items()):
            info = ZipInfo(prefix + name, date_time=(1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, content)
    return buffer.getvalue()


def public_outputs(root, snapshot):
    outputs = {
        "docs/index.html": render_dashboard(snapshot, root / "web").encode("utf-8"),
        "docs/code.html": render_code(root).encode("utf-8"),
    }
    patterns = (".gitignore", "README.md", "build.py", "site_report.py", "docs/.nojekyll",
                "data/*.csv", "sql/*.sql", "tests/*.py", "web/*.html", "web/*.css", "web/*.js",
                "research/*.md")
    members = {
        path.relative_to(root).as_posix(): path.read_text(encoding="utf-8").encode("utf-8")
        for pattern in patterns for path in root.glob(pattern)
    }
    # Sorted members, stable permissions and fixed timestamps make the ZIP reproducible.
    outputs["docs/source.zip"] = project_archive({**members, **outputs})
    # The hosting export includes the offline download too. It can be dropped
    # into an existing repository as one folder without replacing its home page.
    export = project_archive({**members, **outputs}, "india-eu-digital-finance-lab/")
    return outputs, export


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="check that the committed dashboard matches the data")
    args = parser.parse_args()
    try:
        with closing(sqlite3.connect(":memory:")) as db:
            load_database(db)
            snapshot = extract(db)
            outputs, export = public_outputs(ROOT, snapshot)
            if args.check:
                for name, data in outputs.items():
                    path = ROOT / name
                    # Git may check text out using platform-specific line endings.
                    if not path.is_file():
                        raise ValueError(f"{name} is missing. Run python build.py.")
                    actual = (path.read_text(encoding="utf-8").encode("utf-8")
                              if path.suffix == ".html" else path.read_bytes())
                    if actual != data:
                        raise ValueError(f"{name} is missing or stale. Run python build.py.")
                print("Dashboard, source reader and downloadable project match.")
                return 0

            build_dir = ROOT / ".build"
            export_database(db, build_dir / "lab.sqlite")
            atomic_write(build_dir / "india-eu-digital-finance-lab-github.zip", export)
            raw_json = json.dumps(snapshot, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
            atomic_write(build_dir / "analysis.json", raw_json.encode("utf-8"))
            for name, data in outputs.items():
                atomic_write(ROOT / name, data)
    except (OSError, ValueError, InvalidOperation, sqlite3.Error, OverflowError) as exc:
        print(f"Build failed. {exc}", file=sys.stderr)
        return 1

    print(f"Built docs with {len(snapshot['monthly'])} observations "
          f"and {len(snapshot['entities'])} entities.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
