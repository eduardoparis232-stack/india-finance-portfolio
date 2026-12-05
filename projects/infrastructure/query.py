"""Run the published SQL views without third-party packages."""
import argparse

from pipeline import create_database

QUERIES = {
    "overview": """SELECT status, COUNT(*) AS opportunities FROM pipeline_register
                   WHERE category='Pipeline' GROUP BY status ORDER BY status""",
    "base": """SELECT memo_id, ROUND(npv_cr,2) AS npv_inr_crore, ROUND(100*irr,2) AS irr_pct,
               ROUND(threshold,4) AS break_even FROM base_case ORDER BY memo_id""",
    "audit": """SELECT memo_id, COUNT(*) AS scenarios, ROUND(MAX(absolute_difference_cr),9) AS worst_gap_cr
                FROM valuation_reconciliation GROUP BY memo_id ORDER BY memo_id""",
}

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("view", choices=QUERIES)
    view = parser.parse_args().view
    db = create_database()
    cursor = db.execute(QUERIES[view])
    print(" | ".join(name for name, *_ in cursor.description))
    for row in cursor:
        print(" | ".join("—" if value is None else str(value) for value in row))
    db.close()
