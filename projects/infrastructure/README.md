# Digital Infrastructure Investment Pipeline

A public, independent research portfolio by Eduardo Paris González. It screens Indian digital infrastructure for potential Spanish commercial participation. The three financial cases are evidence for practice in investment analysis, supplier economics and public appraisal. The initial implementation and public-source collection were AI-assisted. The portfolio is based on published evidence and independent analysis.

[Public research site](https://digital-infrastructure-investment-pipeline.eduardo232.chatgpt.site/) · [Guía de defensa en español](https://digital-infrastructure-investment-pipeline.eduardo232.chatgpt.site/defensa.html)

## Run from a clean checkout

Use Python 3.10 or newer, including its standard SQLite module. The complete build is offline. No API key, service account, package installation or database server is required.

```sh
python build.py
python -m unittest discover -s tests -v
python build.py --check
python -m http.server 8000 --directory docs
```

Open http://localhost:8000. You can also open `docs/index.html` directly. To run SQL interactively, open `docs/research.sqlite` in DB Browser for SQLite or run the included script:

```sh
python query.py overview
python query.py base
python query.py audit
```

## Case selection and valuation

The register contains 20 dated commercial or investment leads. Three separate cases cover a data-centre investment (Sify), a supplier contract (CMS) and a public programme (PACS). The 54 model combinations vary the operating scenario, one-year delay and exchange-rate shock. Each memo identifies the assumption that would change the decision.

The CMS base case gives ₹29.48 crore NPV. The downside case at zero delay and zero FX shock gives −₹6.20 crore. The inputs distinguish the public contract award, an accounting margin proxy and analyst assumptions. [CMS memo](https://digital-infrastructure-investment-pipeline.eduardo232.chatgpt.site/#memos/cms) · [Dated facts](data/facts.csv) · [Assumptions](data/assumptions.csv)

## Where to start in the code

| File | Responsibility |
| --- | --- |
| `pipeline.py` | Validates CSV contracts, creates SQLite, calculates each scenario and checks discounted cash flow totals. |
| `valuation.py` | Implements three distinct annual ledgers, NPV, conditional IRR and a break-even calculation. |
| `sql/schema.sql` | Foreign keys and constraints link opportunities, sources, institutions, assumptions and outputs. |
| `sql/analysis.sql` | Defines dated register, actor and valuation views. |
| `query.py` | Runs three small analytical queries against a fresh database. |
| `reports.py` | Writes source-cited investment memos and a Spanish discussion guide from the calculated results. |
| `build.py` | Creates the browser payload, CSV exports, SQLite and a deterministic portable source archive. |
| `web/` | Accessible static interface using HTML, CSS and JavaScript. The browser selects precomputed scenarios. |
| `tests/` | Checks source integrity, accounting identities, sensitivity, currency treatment and public exports. |

## Reading the numbers

All monetary model columns are INR crore (1 crore = 10 million INR). EUR million = INR crore × 10 / INR per EUR. A 10% rise in INR per EUR makes a euro costlier. Only the assumed unhedged imported share adds to local initial cost. The euro display also reflects the stressed exchange rate.

Sify is an illustrative unlevered, pre-tax screen over a fixed twenty-year horizon. The benchmark construction cost per MW comes from March 2024 and rent from H1 2025. Confirm signed leases, power costs and staged delivery before interpreting absolute value. CMS models incremental contract receipts. The audited segment margin serves as a proxy for cash contribution. PACS compares a national programme envelope with hypothetical economic benefits. The model treats all initial costs as paid upfront and keeps the final year fixed when operations are delayed. Detailed source locators and limitations appear in each memo.

Published source figures, management estimates, third-party benchmarks and author assumptions carry different evidentiary weight. The register is a curated sample with an emphasis on disclosed procurements, not a census of the Indian market. Unreported project sizes remain unreported. A Spanish firm listed as a possible partner has no implied role in the documented transaction. The project links to original publications and stores attributed inputs and original analysis.
