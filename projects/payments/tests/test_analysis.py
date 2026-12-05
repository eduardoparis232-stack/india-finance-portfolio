import sqlite3
import unittest
from contextlib import closing
from decimal import Decimal
from html.parser import HTMLParser
from io import BytesIO
import json
from math import ceil
from unittest.mock import patch
from zipfile import ZipFile

from build import ROOT, extract, load_database, public_outputs, read_csv, validate_months
from site_report import render_dashboard


class AnalysisTests(unittest.TestCase):
    def test_april_values_match_the_published_units(self):
        with closing(sqlite3.connect(":memory:")) as db:
            load_database(db)
            rows = db.execute(
                "SELECT series_id, reported_volume, transactions, days FROM monthly_activity "
                "WHERE month = '2026-04' ORDER BY series_id"
            ).fetchall()
            self.assertEqual([tuple(row) for row in rows], [
                ("tips_eur", "136170587", 136_170_587, 30),
                ("upi", "22346.80", 22_346_800_000, 30),
            ])

    def test_growth_uses_adjacent_complete_quarters_and_calendar_days(self):
        with closing(sqlite3.connect(":memory:")) as db:
            load_database(db)
            quarters = db.execute(
                "SELECT quarter, days FROM quarterly_activity WHERE series_id = 'upi' ORDER BY quarter"
            ).fetchall()
            self.assertEqual([tuple(row) for row in quarters], [(2, 91), (3, 92)])
            result = db.execute(
                "SELECT change_pct FROM quarterly_change WHERE series_id = 'upi' AND quarter = 3"
            ).fetchone()
            expected = 100 * ((72_235_690_000 / 92) / (68_264_800_000 / 91) - 1)
            self.assertAlmostEqual(result["change_pct"], expected)

    def test_a_missing_month_is_rejected(self):
        with closing(sqlite3.connect(":memory:")) as db:
            load_database(db)
            db.execute("DELETE FROM observations WHERE series_id = 'upi' AND month = '2026-06'")
            with self.assertRaisesRegex(ValueError, "monthly series has gaps"):
                validate_months(db)

    def test_scenarios_recompute_payback_and_allow_a_loss(self):
        with closing(sqlite3.connect(":memory:")) as db:
            load_database(db)
            base = db.execute("SELECT * FROM pilot_economics WHERE scenario = 'Base'").fetchone()
            self.assertAlmostEqual(base["net_monthly_savings_eur"], 800)
            self.assertAlmostEqual(base["payback_months"], 15)
            self.assertEqual(ceil(base["payments_per_month_for_12m_payback"]), 111_112)
            low = db.execute("SELECT * FROM pilot_economics WHERE scenario = 'Conservative'").fetchone()
            self.assertLess(low["net_monthly_savings_eur"], 0)
            self.assertIsNone(low["payback_months"])

    def test_monthly_snapshot_rejects_an_unfinished_reporting_month(self):
        def early_source_check(path, columns):
            for row in read_csv(path, columns):
                if path.name == "sources.csv" and row["source_id"] == "npci_upi":
                    row["checked_on"] = "2026-10-15"
                yield row

        with patch("build.read_csv", early_source_check):
            with closing(sqlite3.connect(":memory:")) as db:
                with self.assertRaisesRegex(ValueError, "still incomplete"):
                    load_database(db)

    def test_quarter_calculation_wraps_across_calendar_years(self):
        with closing(sqlite3.connect(":memory:")) as db:
            load_database(db)
            for month in ("2026-11", "2026-12", "2027-01", "2027-02", "2027-03"):
                db.execute("INSERT INTO observations VALUES ('upi', ?, '100.00', 100000000)", (month,))
            record = db.execute(
                "SELECT previous_daily_average, daily_average FROM quarterly_change "
                "WHERE series_id = 'upi' AND year = 2027 AND quarter = 1"
            ).fetchone()
            self.assertAlmostEqual(record[0], (25_466_700_000 + 200_000_000) / 92)
            self.assertAlmostEqual(record[1], 300_000_000 / 90)

    def test_three_base_cases_and_twelve_month_cutoffs(self):
        with closing(sqlite3.connect(":memory:")) as db:
            load_database(db)
            expected = {"checkout": (68.40, 918), "consent": (705, 250), "reconciliation": (800, 111_112)}
            rows = db.execute("SELECT * FROM opportunity_economics WHERE scenario = 'Base'").fetchall()
            self.assertEqual(len(rows), len(expected))
            for row in rows:
                net, threshold = expected[row["case_id"]]
                self.assertAlmostEqual(row["net_eur"], net)
                self.assertAlmostEqual(row["payback_months"], row["setup_eur"] / net)
                self.assertEqual(ceil(round(row["units_for_12m"], 8)), threshold)
                self.assertGreaterEqual(12 * (threshold * row["eur_per_unit"] - row["fixed_eur"]) + 1e-8,
                                        row["setup_eur"])
                self.assertLess(12 * ((threshold - 1) * row["eur_per_unit"] - row["fixed_eur"]),
                                row["setup_eur"])

    def test_zero_or_negative_unit_margin_cannot_recover_setup(self):
        with closing(sqlite3.connect(":memory:")) as db:
            load_database(db)
            db.execute("UPDATE checkout_scenarios SET fee_per_incremental_sale_eur=12 WHERE scenario='Base'")
            db.execute("UPDATE consent_scenarios SET usable_share=0 WHERE scenario='Base'")
            cases = db.execute(
                "SELECT payback_months, units_for_12m FROM opportunity_economics "
                "WHERE case_id IN ('checkout','consent') AND scenario='Base'"
            ).fetchall()
            self.assertEqual([tuple(r) for r in cases], [(None, None), (None, None)])

    def test_two_independent_calculations_reproduce_the_published_growth(self):
        with closing(sqlite3.connect(":memory:")) as db:
            load_database(db)
            for series, sums, growth in (
                ("upi", (68_264_800_000, 72_235_690_000), Decimal("4.67")),
                ("tips_eur", (427_438_834, 459_193_894), Decimal("6.26")),
            ):
                rate = 100 * (Decimal(sums[1]) * 91 / (Decimal(sums[0]) * 92) - 1)
                self.assertEqual(round(rate, 2), growth)
                actual = db.execute("SELECT change_pct FROM quarterly_change WHERE series_id=? "
                                    "AND year=2026 AND quarter=3", (series,)).fetchone()[0]
                self.assertAlmostEqual(actual, float(rate))

    def test_dashboard_navigation_sources_and_offline_series(self):
        class Page(HTMLParser):
            def __init__(self):
                super().__init__()
                self.ids = []
                self.links = []
                self.capture = False
                self.series_text = ""

            def handle_starttag(self, tag, attrs):
                props = dict(attrs)
                if "id" in props:
                    self.ids.append(props["id"])
                if tag == "a":
                    self.links.append(props["href"])
                if tag == "script" and props.get("id") == "series-data":
                    self.capture = True

            def handle_endtag(self, tag):
                if tag == "script":
                    self.capture = False

            def handle_data(self, data):
                if self.capture:
                    self.series_text += data

        with closing(sqlite3.connect(":memory:")) as db:
            load_database(db)
            snapshot = extract(db)
        document = Page()
        document.feed(render_dashboard(snapshot, ROOT / "web"))
        self.assertEqual(len(document.ids), len(set(document.ids)))
        for url in document.links:
            if url.startswith("#"):
                self.assertIn(url[1:], document.ids)
            elif url != "code.html":
                self.assertTrue(url.startswith("https://"), url)
        series = json.loads(document.series_text)
        self.assertEqual(sum(len(s["points"]) for s in series), len(snapshot["monthly"]))
        self.assertEqual(len(snapshot["entities"]), len({e["entity_id"] for e in snapshot["entities"]}))
        self.assertTrue(all(e["source_id"] in snapshot["sources"] for e in snapshot["entities"]))

    def test_github_export_contains_the_offline_site_and_all_its_local_targets(self):
        with closing(sqlite3.connect(":memory:")) as db:
            load_database(db)
            outputs, release = public_outputs(ROOT, extract(db))
        prefix = "india-eu-digital-finance-lab/"
        with ZipFile(BytesIO(release)) as archive:
            self.assertIsNone(archive.testzip())
            self.assertTrue(all(name.startswith(prefix) for name in archive.namelist()))
            for name, data in outputs.items():
                self.assertEqual(archive.read(prefix + name), data)
            self.assertIn('href="code.html"', outputs["docs/index.html"].decode())
            self.assertIn('href="source.zip"', outputs["docs/code.html"].decode())
            for name in ("build.py", "sql/analysis.sql", "tests/test_analysis.py", "data/entities.csv"):
                self.assertIn(prefix + name, archive.namelist())
