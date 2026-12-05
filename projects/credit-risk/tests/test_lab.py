"""Regression checks across primary observations, estimands and browser calculations."""
import io
import json
import shutil
import subprocess
import sys
import unittest
from pathlib import Path
from zipfile import ZipFile

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from audit import choose_threshold,confusion,wilson
from forecast import walk_forward
from lender_model import rolling_ridge,evaluate
from research import create_database,records
from stress import portfolio,validation_fixtures


class ReleaseTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db=create_database()
        cls.books=json.loads((ROOT/"data/portfolios.json").read_text(encoding="utf-8"))

    @classmethod
    def tearDownClass(cls):
        cls.db.close()

    def test_primary_country_values(self):
        r=self.db.execute("""SELECT credit,doubtful,npl_pct FROM sector_snapshot
            WHERE country='Spain' AND sector='Trade & repairs' AND period='2025-12-31'""").fetchone()
        self.assertEqual(tuple(r[:2]),(83028,4303))
        self.assertAlmostEqual(r[2],100*4303/83028)
        a=self.db.execute("""SELECT npl_pct,credit FROM sector_snapshot WHERE country='India'
            AND sector='Agriculture' AND period='2026-03-31' AND npl_pct IS NOT NULL""").fetchone()
        self.assertEqual(tuple(a),(5.1,None))
        self.assertFalse(self.db.execute("""SELECT 1 FROM sector_snapshot WHERE country='India'
                     AND credit IS NOT NULL AND npl_pct IS NOT NULL""").fetchone())

    def test_real_companies(self):
        q="""SELECT value FROM companies WHERE issuer=? AND measure='Gross NPA ratio' AND period=?"""
        for name,period,value in [("CreditAccess Grameen","2026-09-30",1.79),("CreditAccess Grameen","2025-03-31",4.76),
                                  ("HDFC Bank","2026-03-31",1.15),("ICICI Bank","2026-03-31",1.44)]:
            self.assertAlmostEqual(self.db.execute(q,(name,period)).fetchone()[0],value)
        for group in records(self.db,"SELECT * FROM pd_bands"):
            self.assertAlmostEqual(round(100*group["defaults"]/group["obligors"],2),group["observed_rate"],places=2)
        r=self.db.execute("SELECT COUNT(*),COUNT(DISTINCT portfolio) FROM pd_bands").fetchone()
        self.assertEqual(tuple(r),(24,2))

    def test_forecast_window(self):
        row=self.db.execute("SELECT forecasts,previous_mae_bp,mean_mae_bp FROM forecast_errors WHERE series='CreditAccess Grameen'").fetchone()
        self.assertEqual(row[0],11)
        self.assertEqual(tuple(round(x,2) for x in row[1:]),(68.55,122.14))
        dates=["2024-03-31","2024-06-30","2024-09-30","2025-03-31","2025-06-30"]
        self.assertEqual(walk_forward("gap",[dict(period=d,value=i,source_id="x") for i,d in enumerate(dates)]),[])

    def test_findex_missing_and_observed(self):
        q="SELECT value_pct FROM inclusion WHERE country=? AND year=2024 AND dimension='total' AND indicator=?"
        self.assertIsNone(self.db.execute(q,("Spain","borrowed_formally")).fetchone()[0])
        self.assertAlmostEqual(self.db.execute(q,("India","account")).fetchone()[0],89.0248,places=3)
        r=self.db.execute("SELECT COUNT(*),COUNT(value_pct) FROM inclusion").fetchone()
        self.assertEqual(tuple(r),(260,169))

    def test_indian_lender_ml_uses_only_preceding_data(self):
        source=records(self.db,"SELECT period,value,source_id FROM companies WHERE issuer='CreditAccess Grameen' AND measure='Gross NPA ratio' ORDER BY period")
        forecasts=rolling_ridge(source)
        self.assertEqual(len(forecasts),7)
        self.assertAlmostEqual(evaluate(forecasts)["ridge"],70.22608069)
        self.assertAlmostEqual(evaluate(forecasts)["persistence"],64.57142857)
        changed=[{**r,"value":10} if i==8 else r for i,r in enumerate(source)]
        self.assertEqual(rolling_ridge(changed)[0]["ridge"],forecasts[0]["ridge"])
        self.assertNotEqual(rolling_ridge(changed)[0]["actual"],forecasts[0]["actual"])

    def test_trial_and_provider_evidence(self):
        r=self.db.execute("SELECT effect_pp,se_pp,sample,clusters FROM microcredit WHERE weeks=24").fetchone()
        self.assertEqual(tuple(r),(6.96,2.8,845,169))
        self.assertEqual(round(r[0]-1.96*r[1],2),1.47)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM providers").fetchone()[0],4)

    def test_stress_closed_form(self):
        book=self.books[-1]["rows"]
        self.assertAlmostEqual(portfolio(book,budget=.15)["loss"],.08)
        adverse=portfolio(book,pd_shock=1.5,lgd_shock=10,ccf_shock=15,budget=.15)
        self.assertAlmostEqual(adverse["loss"],.175)
        self.assertAlmostEqual(adverse["reverse_pd"],3)
        with self.assertRaises(ValueError): portfolio(book,target="Missing",budget=.15)
        empty=portfolio([{**book[0],"drawn":0}],budget=1)
        self.assertIsNone(empty["reverse_pd"])
        self.assertIsNone(portfolio(book,budget=50)["reverse_pd"])

    def test_audit_and_holdout(self):
        for model in ("boosting","logistic"):
            rows=records(self.db,"SELECT * FROM score_bins WHERE dimension='all' AND model=?",(model,))
            valid=[r for r in rows if r["split"]=="validation"]
            test=[r for r in rows if r["split"]=="test"]
            cut=choose_threshold(valid)
            c=confusion(valid,cut)
            self.assertLessEqual(1000*c["reviews"],100*c["n"])
            scored=confusion(test,cut)
            self.assertGreater(scored["n"],0)
            self.assertEqual(scored["n"],sum(scored[k] for k in ("tp","tn","fp","fn")))
            self.assertEqual(confusion(test,100)["reviews"],0)
            self.assertEqual(confusion(test,0)["reviews"],scored["n"])
            with self.assertRaises(ValueError):choose_threshold(test)
        self.assertIsNone(wilson(0,0))
        self.assertTrue(wilson(1,10)[0]<.1<wilson(1,10)[1])

    @unittest.skipUnless(shutil.which("node"),"Node is optional for browser parity")
    def test_browser_python_parity(self):
        specs=validation_fixtures(self.books)
        bins=records(self.db,"SELECT * FROM score_bins WHERE dimension='all' AND split='validation' AND model='logistic'")
        payload={"specs":[s["input"] for s in specs],"bins":bins}
        p=subprocess.run(["node","tests/parity.js"],cwd=ROOT,input=json.dumps(payload),
                         text=True,capture_output=True,check=True)
        other=json.loads(p.stdout)
        for js,py in zip(other["portfolios"],specs,strict=True):
            for field in ("ead","loss","delta","reverse_pd"):
                expected=py["output"][field]
                if expected is None:self.assertIsNone(js[field])
                else:self.assertAlmostEqual(js[field],expected,places=9)
        self.assertEqual(other["threshold"],choose_threshold(bins))
        self.assertEqual(other["confusion"],confusion(bins,other["threshold"]))

    @unittest.skipUnless(shutil.which("node"), "Node checks the interactive charts")
    def test_interactive_charts_use_the_evaluated_release(self):
        subprocess.run(["node", "tests/chart_contract.js"], cwd=ROOT, check=True)

    def test_distribution(self):
        path=ROOT/"docs/source.zip"
        if not path.exists():self.skipTest("Run python build.py first")
        with ZipFile(path) as archive:
            names=archive.namelist()
            for item in ("docs/index.html","docs/research.sqlite","research.py","sql/analysis.sql","data/model/model_histogram.csv"):
                self.assertTrue(any(n.endswith("/"+item) for n in names),item)
            self.assertFalse(any("/.git/" in n or "/.openai/" in n for n in names))
