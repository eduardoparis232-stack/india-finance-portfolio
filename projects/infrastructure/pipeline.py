"""Load the research snapshot and reproduce the complete scenario grid in SQLite."""
import csv
import math
import sqlite3
from datetime import date
from itertools import product
from pathlib import Path
from urllib.parse import urlsplit

from valuation import CALCULATORS, PARAMETERS, SCENARIOS, evaluate

ROOT = Path(__file__).resolve().parent
TABLES = ("snapshot", "sources", "projects", "participants", "routes", "memos", "facts", "assumptions")
GRID = tuple(product(SCENARIOS, (0, 1), (0, 10, 20)))


def records(db, query, args=()):
    return [dict(row) for row in db.execute(query, args)]


def load_csv(db, table):
    columns = [row["name"] for row in db.execute(f"PRAGMA table_info({table})")]
    with (ROOT / "data" / (table + ".csv")).open(encoding="utf-8", newline="") as stream:
        rows = csv.DictReader(stream)
        if rows.fieldnames != columns:
            raise ValueError(f"{table}: header must match {columns}")
        for line, row in enumerate(rows, 2):
            if None in row or any(value is None for value in row.values()):
                raise ValueError(f"{table}:{line}: invalid number of fields")
            values = [row[key].strip() or None for key in columns]
            marks = ",".join("?" for _ in values)
            db.execute(f"INSERT INTO {table} VALUES ({marks})", values)


def validate_inputs(db):
    snapshot = records(db, "SELECT * FROM snapshot")
    if len(snapshot) != 1:
        raise ValueError("Exactly one dated release is required")
    cutoff = date.fromisoformat(snapshot[0]["as_of"])
    for row in records(db, "SELECT * FROM projects"):
        published = date.fromisoformat(row["evidence_date"])
        if published > cutoff:
            raise ValueError(f"Future evidence in {row['project_id']}")
        if row["deadline"] and date.fromisoformat(row["deadline"]) < published:
            raise ValueError(f"Invalid closing date in {row['project_id']}")
    for row in records(db, "SELECT * FROM sources"):
        url = urlsplit(row["url"])
        if url.scheme != "https" or not url.hostname or url.username or url.password:
            raise ValueError(f"Invalid public source URL in {row['source_id']}")
    for row in records(db, "SELECT * FROM facts"):
        if not isinstance(row["value"], (float, int)) or not math.isfinite(row["value"]):
            raise ValueError(f"Invalid fact {row['fact_id']}")
    cases = {row["memo_id"] for row in db.execute("SELECT memo_id FROM memos")}
    if cases != set(CALCULATORS):
        raise ValueError("Every memo needs a valuation model")
    if db.execute("""SELECT COUNT(*) FROM projects p LEFT JOIN participants a USING(project_id)
                     WHERE a.organisation IS NULL""").fetchone()[0]:
        raise ValueError("Every project needs a documented participant")


def model_inputs(db, case, scenario):
    facts = {r["fact_id"]: r["value"] for r in db.execute(
        "SELECT fact_id, value FROM facts WHERE memo_id=?", (case,))}
    assumptions = records(db, "SELECT * FROM assumptions WHERE memo_id=?", (case,))
    params = {r["parameter"]: r[scenario.lower()] for r in assumptions}
    if set(params) != PARAMETERS[case]:
        raise ValueError(f"Incomplete assumptions for {case}")
    return facts, params


def create_database():
    db = sqlite3.connect(":memory:")
    db.row_factory = sqlite3.Row
    db.executescript((ROOT / "sql/schema.sql").read_text(encoding="utf-8"))
    with db:
        for table in TABLES:
            load_csv(db, table)
        validate_inputs(db)
        for case in CALCULATORS:
            for scenario, delay, fx in GRID:
                facts, params = model_inputs(db, case, scenario)
                result = evaluate(case, facts, params, delay, fx)
                key = (case, scenario, delay, fx)
                db.execute("INSERT INTO valuations VALUES (?,?,?,?,?,?,?)",
                           (*key, result["npv_cr"], result["irr"], result["threshold"]))
                for line in result["cashflows"]:
                    db.execute("INSERT INTO cash_flows VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                               (*key, line["year"], line["benefit_cr"], line["operating_cost_cr"],
                                line["investment_cr"], line["working_capital_cr"], line["net_cr"],
                                line["present_cr"]))
    db.executescript((ROOT / "sql/analysis.sql").read_text(encoding="utf-8"))
    if db.execute("SELECT MAX(absolute_difference_cr) FROM valuation_reconciliation").fetchone()[0] > 1e-7:
        raise ArithmeticError("NPV reconciliation failed")
    if db.execute("PRAGMA foreign_key_check").fetchall():
        raise ValueError("Foreign-key check failed")
    return db
