import csv
import math
import sqlite3
import unittest
from zipfile import ZipFile

from build import SLUG, archive, source_files
from pipeline import GRID, ROOT, create_database, model_inputs, records
from valuation import CALCULATORS, conventional_irr, evaluate, present_value


class InvestmentResearchTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db = create_database()

    @classmethod
    def tearDownClass(cls):
        cls.db.close()

    def test_release_scope_and_dates(self):
        rows = records(self.db, "SELECT * FROM pipeline_register")
        active = [r for r in rows if r["category"] == "Pipeline"]
        self.assertEqual(len(active),20)
        self.assertEqual(sum(r["status"]=="Dated notice" for r in active),14)
        self.assertEqual(sum(r["status"]=="Monitor rollout" for r in active),6)
        self.assertEqual(sum(r["category"]=="Case study" for r in rows),3)
        uco = next(r for r in active if r["project_id"]=="uco-fx")
        self.assertEqual(uco["days_to_deadline"],1)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE projects SET deadline='2010-01-01' WHERE project_id='uco-fx'")

    def test_reference_ratios_use_consistent_units(self):
        ratios = {r["ratio"]:r["value"] for r in records(self.db,"SELECT * FROM reference_ratios")}
        self.assertAlmostEqual(ratios["cms_gross_atm_month"],16666.6666667,places=4)
        self.assertAlmostEqual(ratios["cms_segment_margin"],3012.14/15965.18)
        self.assertAlmostEqual(ratios["pacs_cost_per_approved"],2925.39*10_000_000/79630,places=5)
        self.assertAlmostEqual(ratios["pacs_coverage"],54707/79630)

    def test_simple_dcf_and_irr(self):
        self.assertAlmostEqual(present_value([-100,110],.1),0,places=10)
        self.assertAlmostEqual(conventional_irr([-100,0,121]),.1,places=10)
        self.assertIsNone(conventional_irr([-100,120,-30]))
        self.assertIsNone(conventional_irr([-100,0,0]))

    def test_grid_and_accounting(self):
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM valuations").fetchone()[0],3*len(GRID))
        self.assertEqual(self.db.execute("PRAGMA foreign_key_check").fetchall(),[])
        max_error = self.db.execute("SELECT MAX(absolute_difference_cr) FROM valuation_reconciliation").fetchone()[0]
        self.assertLess(max_error,1e-7)
        for row in records(self.db,"SELECT * FROM cash_flows"):
            expected=row["benefit_cr"]-row["investment_cr"]-row["operating_cost_cr"]-row["working_capital_cr"]
            self.assertAlmostEqual(expected,row["net_cr"],places=8)

    def test_all_break_even_drivers_reprice_to_zero(self):
        for case,calculator in CALCULATORS.items():
            for scenario,delay,fx in GRID:
                f,p=model_inputs(self.db,case,scenario)
                v=evaluate(case,f,p,delay,fx)
                rows=calculator(f,p,delay,fx/100,v["threshold"])
                self.assertAlmostEqual(present_value([r["net_cr"] for r in rows],p["hurdle"]),0,places=6)

    def test_currency_exposure_and_translation(self):
        for case in CALCULATORS:
            f,p=model_inputs(self.db,case,"Base")
            zero=evaluate(case,f,p)
            stressed=evaluate(case,f,p,fx_shock=20)
            if case=="pacs":
                self.assertEqual(zero["npv_cr"],stressed["npv_cr"])
                self.assertIsNone(zero["irr"])
            else:
                self.assertLess(stressed["npv_cr"],zero["npv_cr"])
            rate=self.db.execute("SELECT value FROM facts WHERE fact_id='fx_inr_eur'").fetchone()[0]
            self.assertNotEqual(zero["npv_cr"]*10/rate,stressed["npv_cr"]*10/(rate*1.2))
        self.assertEqual(rate,101.904)

    def test_lost_operating_year_reduces_value_in_base(self):
        for case in CALCULATORS:
            f,p=model_inputs(self.db,case,"Base")
            on_time=evaluate(case,f,p)
            late=evaluate(case,f,p,delay=1)
            self.assertEqual(len(on_time["cashflows"]),len(late["cashflows"]))
            self.assertLess(late["npv_cr"],on_time["npv_cr"])

    def test_cms_setup_exercise_and_working_capital(self):
        f,p=model_inputs(self.db,"cms","Base")
        base=evaluate("cms",f,p)
        revised=evaluate("cms",f,{**p,"setup_per_atm":p["setup_per_atm"]+5000})
        self.assertAlmostEqual(base["npv_cr"]-revised["npv_cr"],2.5)
        self.assertAlmostEqual(sum(r["working_capital_cr"] for r in base["cashflows"]),0)
        self.assertAlmostEqual(sum(r["benefit_cr"] for r in base["cashflows"]),f["cms_incremental"])

    def test_sify_funding_and_capacity_are_separate(self):
        f,p=model_inputs(self.db,"sify","Base")
        model=evaluate("sify",f,p)
        self.assertEqual(model["cashflows"][0]["investment_cr"],103*65)
        self.assertGreater(model["threshold"],1)
        self.assertEqual(model["npv_cr"],evaluate("sify",{**f,"sify_loan":1},p)["npv_cr"])

    def test_invalid_model_parameters_fail(self):
        f,p=model_inputs(self.db,"sify","Base")
        for changes in ({"occupancy":1.1},{"rent":math.nan},{"life":1},{"hurdle":-.1}):
            with self.assertRaises(ValueError):
                evaluate("sify",f,{**p,**changes})
        with self.assertRaises(ValueError):
            evaluate("sify",f,p,fx_shock=99)

    def test_public_exports_match_model(self):
        for filename,expected in (("pipeline.csv",20),("valuations.csv",54)):
            with (ROOT/"docs"/filename).open(encoding="utf-8",newline="") as stream:
                self.assertEqual(len(list(csv.DictReader(stream))),expected)
        with (ROOT/"docs/cashflows.csv").open(encoding="utf-8",newline="") as stream:
            self.assertEqual(len(list(csv.DictReader(stream))),self.db.execute("SELECT COUNT(*) FROM cash_flows").fetchone()[0])
        dbfile=sqlite3.connect((ROOT/"docs/research.sqlite").as_uri()+"?mode=ro",uri=True)
        self.assertEqual(dbfile.execute("PRAGMA integrity_check").fetchone()[0],"ok")
        dbfile.close()

    def test_portable_archive_and_sources(self):
        code=source_files()
        self.assertEqual(archive(code),archive(code))
        with ZipFile(ROOT/"docs/source.zip") as zipped:
            self.assertIsNone(zipped.testzip())
            self.assertIn(SLUG+"/docs/index.html",zipped.namelist())
            for name,content in code.items():
                self.assertEqual(zipped.read(SLUG+"/"+name),content)
            self.assertFalse(any("/.openai/" in s or "/.git/" in s for s in zipped.namelist()))
        self.assertTrue((ROOT/"docs/.nojekyll").exists())


if __name__ == "__main__":
    unittest.main()
