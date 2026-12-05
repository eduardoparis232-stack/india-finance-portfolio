"""Assemble the dated public evidence into a local SQLite database."""
import csv
import math
import sqlite3
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

from forecast import walk_forward
from lender_model import rolling_ridge

ROOT = Path(__file__).resolve().parent
RELEASE = "2026-12-01"
TABLES = ("sources", "sectors", "companies", "pd_bands", "inclusion", "microcredit", "providers")
MODEL_DIR = ROOT / "data" / "model"


def csv_rows(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        return list(csv.DictReader(stream))


def records(db, sql, args=()):
    return [dict(row) for row in db.execute(sql, args)]


def load_table(db, table):
    names = [c["name"] for c in db.execute(f"PRAGMA table_info({table})")]
    rows = csv_rows(ROOT / "data" / f"{table}.csv")
    if not rows or list(rows[0]) != names:
        raise ValueError(f"{table}.csv header must match {names}")
    for row in rows:
        if None in row or None in row.values():
            raise ValueError(f"Malformed CSV row in {table}")
    db.executemany(f"INSERT INTO {table} VALUES ({','.join('?' for _ in names)})",
                   ([r[k].strip() or None for k in names] for r in rows))


def load_scores(db):
    bins = csv_rows(MODEL_DIR / "model_histogram.csv")
    db.executemany("INSERT INTO score_bins VALUES (?,?,?,?,?,?,?,?)", (
        (r["model"], r["split"], r["dimension"], r["group"], r["bin"], r["n"],
         r["positives"], r["sum_probability"]) for r in bins))


def add_forecasts(db):
    targets = {}
    sectors = records(db, """SELECT sector, period, npl_pct AS value, risk_source AS source_id
                             FROM sector_snapshot WHERE country='Spain' AND npl_pct IS NOT NULL""")
    for row in sectors:
        targets.setdefault("Spain · "+row["sector"], []).append(row)
    for row in records(db, """SELECT period, value, source_id FROM companies
                             WHERE issuer='CreditAccess Grameen' AND measure='Gross NPA ratio'"""):
        targets.setdefault("CreditAccess Grameen", []).append(row)
    for series, points in targets.items():
        rows = walk_forward(series, points)
        db.executemany("""INSERT INTO forecasts VALUES (:series,:period,:actual_pct,
                        :last_quarter,:trailing_mean,:source_id)""", rows)
    issuer = targets.get("CreditAccess Grameen", [])
    db.executemany("""INSERT INTO lender_forecasts VALUES (:period,:training_through,:history_quarters,
                  :training_pairs,:coefficient,:actual,:ridge,:persistence,:trailing_mean,:source_id)""",
                  rolling_ridge(issuer))


def validate(db):
    for row in records(db, "SELECT * FROM sources"):
        url = urlsplit(row["url"])
        if url.scheme != "https" or not url.netloc or url.username or url.password:
            raise ValueError(f"Invalid source {row['source_id']}")
    for table in ("sectors","companies","pd_bands","forecasts"):
        for (period,) in db.execute(f"SELECT DISTINCT period FROM {table}"):
            if date.fromisoformat(period) > date.fromisoformat(RELEASE):
                raise ValueError(f"Observation beyond research release in {table}")
    for table, field in (("sectors","value"),("companies","value"),("score_bins","sum_probability")):
        for (value,) in db.execute(f"SELECT {field} FROM {table}"):
            if not isinstance(value,(int,float)) or not math.isfinite(value):
                raise ValueError(f"Non-numeric input in {table}.{field}")
    if db.execute("SELECT COUNT(*) FROM sector_snapshot WHERE npl_pct>100").fetchone()[0]:
        raise ArithmeticError("Doubtful credit cannot exceed outstanding credit")
    for row in records(db, "SELECT * FROM model_totals WHERE dimension='all'"):
        for dimension in ("sex","age"):
            by_group = db.execute("""SELECT SUM(accounts), SUM(events) FROM model_totals
                        WHERE model=? AND split=? AND dimension=?""",
                        (row["model"],row["split"],dimension)).fetchone()
            if tuple(by_group) != (row["accounts"],row["events"]):
                raise ArithmeticError(f"Inconsistent audit totals in {dimension}")
    if db.execute("PRAGMA foreign_key_check").fetchall():
        raise ValueError("An observation has no public source")


def create_database():
    db = sqlite3.connect(":memory:")
    db.row_factory = sqlite3.Row
    db.executescript((ROOT/"sql/schema.sql").read_text(encoding="utf-8"))
    db.executescript((ROOT/"sql/analysis.sql").read_text(encoding="utf-8"))
    with db:
        for name in TABLES:
            load_table(db, name)
        load_scores(db)
        add_forecasts(db)
        validate(db)
    return db
