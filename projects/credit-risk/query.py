"""Run a small set of interview-ready queries on the dated research database."""
import argparse
import csv
import sys
from research import create_database

QUERIES = {
    "forecast":"SELECT * FROM forecast_errors ORDER BY series",
    "sector":"""WITH r AS (SELECT *, RANK() OVER (PARTITION BY country,sector
                ORDER BY period DESC) AS position FROM sector_snapshot WHERE npl_pct IS NOT NULL)
                SELECT country, sector, period, ROUND(npl_pct,3) AS npl_pct, perimeter
                FROM r WHERE position=1 ORDER BY country,sector""",
    "model":"""SELECT model,split,accounts,events,ROUND(mean_prediction,4) AS mean_prediction
               FROM model_totals WHERE dimension='all' ORDER BY split,model""",
    "inclusion":"""SELECT country,year,indicator,ROUND(value_pct,2) AS value_pct
                   FROM inclusion WHERE dimension='total' AND year>=2021 ORDER BY country,indicator,year"""
}
if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("query",choices=QUERIES)
    db=create_database()
    try:
        cur=db.execute(QUERIES[parser.parse_args().query])
        writer=csv.writer(sys.stdout,lineterminator="\n")
        writer.writerow([c[0] for c in cur.description]);writer.writerows(cur)
    finally:
        db.close()
