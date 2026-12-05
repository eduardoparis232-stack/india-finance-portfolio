"""Normalise dated primary evidence. Run after updating a documented input in evidence/."""
import csv
import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent
EVIDENCE = ROOT / "evidence"
SECTOR_NAMES = {"agriculture":"Agriculture", "industry":"Industry", "services":"Services",
                "retail":"Personal loans", "personal_loans":"Personal loans",
                "all_productive":"All productive activities", "construction":"Construction",
                "trade_and_repairs":"Trade & repairs"}
COUNTRY = {"IND":"India", "ESP":"Spain", "IN":"India", "ES":"Spain"}


def read(name):
    with (EVIDENCE/name).open(encoding="utf-8-sig", newline="") as stream:
        return list(csv.DictReader(stream))


def prepare():
    tables = {name: [] for name in ("sources","sectors","companies","pd_bands",
                                    "inclusion","microcredit","providers")}
    sources = {}
    def source(key, publisher, title, url, locator):
        sources.setdefault(key, (key,publisher,title,url,locator))
        return key

    for r in read("sector/sources.csv"):
        url = r["evidence_url"] if r["source_id"].startswith("BDE") else r["source_url"]
        source(r["source_id"],r["publisher"],r["title"],url,r["vintage"]+" · "+r["evidence_locator"])
    def sector(country, r, perimeter, measure, value, unit):
        tables["sectors"].append((country,r["period_end"],SECTOR_NAMES[r["sector"]],perimeter,
                                  measure,r[value],unit,r["source_id"]))
    for r in read("sector/spain_be0418.csv"):
        scope="Resident productive activities · credit institutions and specialised lenders"
        sector("Spain",r,scope,"Credit outstanding","credit_eur_m","EUR million")
        sector("Spain",r,scope,"Doubtful credit","doubtful_eur_m","EUR million")
    for r in read("sector/india_gnpa.csv"):
        scope = ("Domestic commercial banks · public, private and foreign" if r["period_end"]<"2023-09"
                 else "Domestic commercial banks · including small finance banks")
        sector("India",r,scope,"Reported NPL ratio","gnpa_pct","%")
    for r in read("sector/india_sector_credit.csv"):
        sector("India",r,"Selected reporting banks · SIBC","Credit outstanding",
               "credit_outstanding_inr_crore","INR crore")

    for r in read("lender/creditaccess_sources.csv"):
        source(r["source_id"],r["publisher"],r["title"],r["url"],r["locator"])
    for r in read("lender/creditaccess_quarterly.csv"):
        items=[("Gross NPA ratio","gnpa_pct","%"),("Portfolio at risk >90 days","par90_pct","%"),
               (r["portfolio_label"],"portfolio_inr_crore","INR crore"),
               ("Quarterly disbursements","disbursements_inr_crore","INR crore")]
        for label, variable, unit in items:
            tables["companies"].append(("CreditAccess Grameen","India",r["period_end"],label,
                r[variable],unit,"Issuer-reported consolidated portfolio",r["source_id"]))
    for r in read("company/india_bank_gnpa.csv"):
        name=r["company"]
        key=name.split()[0].lower()+r["as_of"][:4]
        asset=source(key+"a",name,"Standalone asset quality · "+r["as_of"],r["asset_schedule_url"],r["asset_locator"])
        ratio=source(key+"r",name,"Published gross NPA ratio · "+r["as_of"],r["ratio_source_url"],
                     "Standalone asset quality. Gross NPA as a percentage of gross advances.")
        for measure,value,unit,document in [("Gross NPA ratio","gross_npa_pct","%",ratio),
            ("Gross NPA balance","gross_npa_inr_crore","INR crore",asset),
            ("Gross advances","gross_advances_inr_crore","INR crore",asset)]:
            tables["companies"].append((name,"India",r["as_of"],measure,r[value],unit,r["scope"],document))
    for r in read("company/santander_cr9_2025.csv"):
        src=source("SAN_CR9","Banco Santander Group","Pillar 3 disclosure 2025",
                   r["source_url"],"EU CR9, printed pages 159–160. Retail memo portfolios; global prudential group.")
        name=("Retail · secured, non-SME" if "Sec" in r["exposure_class_source"] else "Retail · other, non-SME")
        lo,hi=r["pd_bucket_lower_pct"],r["pd_bucket_upper_exclusive_pct"]
        tables["pd_bands"].append((name,lo+"–<"+hi+"%",round(float(lo)*1000),r["obligors"],
            r["defaulted"],r["average_pd_pct"],r["observed_default_pct"],r["scope"],r["as_of"],src))
    provider_text={"Iberinform":("Iberinform","Commercial information","A 12-month score ranks corporate late-payment risk."),
             "INBONIS Rating":("INBONIS Rating","Credit rating agency","Issuer credit ratings for SMEs and mid-cap companies."),
             "CRIF":("CRIF Credit Information Services","Credit bureau","PERFORM uses commercial credit-file information to score enterprises."),
             "Perfios":("Perfios","Financial analytics","Bank Statement Analyser extracts and classifies bank transactions.")}
    seen=set()
    for r in read("company/risk_vendors.csv"):
        key="CRIF" if r["company"].startswith("CRIF") else r["company"]
        if key in seen: continue
        seen.add(key)
        name,role,capability=provider_text[key]
        sid=source("vendor_"+key.split()[0].lower(),name,r["product_es"],r["source_url"],r["source_locator"])
        tables["providers"].append((name,COUNTRY[r["market"]],role,capability,sid))
    meta=json.loads((EVIDENCE/"inclusion/source_manifest.json").read_text(encoding="utf-8-sig"))
    findex=source("FINDEX","World Bank",meta["findex"]["release"],meta["findex"]["country_source_url"],
                  "Country-level indicators, source 28, survey waves 2011–2024. CC BY 4.0.")
    trial=source("KOLKATA","Field, Pande, Papp & Rigol","Does the Classic Microfinance Model Discourage Entrepreneurship Among the Poor?",
                  meta["kolkata"]["article"],meta["kolkata"]["source_table"])
    for r in read("inclusion/findex_ind_esp.csv"):
        tables["inclusion"].append((COUNTRY[r["iso3"]],r["year"],r["indicator"],r["dimension"],
            r["group"],r["value_pct"],findex))
    grouped={}
    for r in read("inclusion/kolkata_table3.csv"):
        grouped.setdefault(int(r["weeks_after_final_due"]),{})[r["panel"]]=r
    for weeks, panels in sorted(grouped.items()):
        a,b=panels["stratum_fe"],panels["stratum_fe_plus_controls"]
        def pct(row,field): return round(100*float(row[field]),6)
        tables["microcredit"].append((weeks,pct(a,"control_mean"),pct(a,"itt_difference"),
            pct(a,"itt_cluster_se"),pct(b,"itt_difference"),pct(b,"itt_cluster_se"),
            a["n_clients"],a["n_loan_groups"],trial))
    source("UCI","I-Cheng Yeh · UCI Machine Learning Repository","Default of Credit Card Clients",
           "https://doi.org/10.24432/C55S3H","Taiwan, 2005. Next-month default and six months of prior records. CC BY 4.0.")
    source("AI_ACT","European Commission","AI Act · creditworthiness of natural persons",
           "https://ai-act-service-desk.ec.europa.eu/en/essential-services","Annex III, point 5(b), including the financial fraud detection exception.")
    source("GDPR","European Union","General Data Protection Regulation",
           "https://eur-lex.europa.eu/eli/reg/2016/679/oj","Article 22. Automated individual decision-making and safeguards.")
    source("RBI_DL","Reserve Bank of India","Reserve Bank of India (Digital Lending) Directions, 2025",
           "https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=12848","Creditworthiness assessment, data collection and use for covered regulated entities.")
    source("BDE_TERMS","Banco de España","Reuse of Banco de España statistics",
           "https://www.bde.es/wbe/es/estadisticas/recursos/terminos/terminos-de-uso.html","Attribution and release-date conditions.")
    tables["sources"]=sorted(sources.values())
    db=sqlite3.connect(":memory:")
    db.executescript((ROOT/"sql/schema.sql").read_text(encoding="utf-8"))
    for name,rows in tables.items():
        headers=[r[1] for r in db.execute(f"PRAGMA table_info({name})")]
        with (ROOT/"data"/(name+".csv")).open("w",encoding="utf-8",newline="") as out:
            writer=csv.writer(out,lineterminator="\n")
            writer.writerow(headers)
            writer.writerows(rows)
    db.close()


if __name__=="__main__":
    prepare()
