# India Finance Portfolio

Three applied studies by **Eduardo Paris González** on Indian payments, infrastructure investment and credit risk. Each project includes a working browser demo, dated public sources and a reproducible Python and SQLite analysis.

**[Open the interactive portfolio](https://eduardoparis232-stack.github.io/india-finance-portfolio/)**

| Project | Decision and result | Explore |
| --- | --- | --- |
| **India–EU Digital Finance & Investment Lab** | Which pilot warrants a field test? Of three illustrative pilots, consent-based SME applications are the only base case to recover setup costs within 12 months. Modelled payback is **6.4 months**, conditional on redeploying staff time. | [Dashboard](https://eduardoparis232-stack.github.io/india-finance-portfolio/payments/) · [SQL](projects/payments/sql/analysis.sql) · [Pilot memo](projects/payments/research/consent_memo.md) |
| **Digital Infrastructure Investment Pipeline** | Which assumptions change a diligence decision? Across 20 screened opportunities and three detailed cases, the CMS ATM contract model moves from **₹29.48 crore** net present value in the base case to **−₹6.20 crore** in the downside case. Both assume on-time delivery and zero FX shock. | [CMS valuation](https://eduardoparis232-stack.github.io/india-finance-portfolio/infrastructure/#memos/cms) · [Python valuation](projects/infrastructure/valuation.py) · [Model inputs](projects/infrastructure/data/assumptions.csv) |
| **AI for Financial Risk & Inclusion Lab** | Does a more complex model improve a lender forecast? On seven held-out Indian quarters, repeating CreditAccess Grameen’s last GNPA ratio gives **64.57 bp** mean absolute error versus **70.23 bp** for ridge. A separate Taiwan repayment benchmark evaluates individual-level error and calibration. | [Risk lab](https://eduardoparis232-stack.github.io/india-finance-portfolio/credit-risk/) · [Interactive charts](https://eduardoparis232-stack.github.io/india-finance-portfolio/credit-risk/charts.html?tab=modelos) · [Forecast code](projects/credit-risk/lender_model.py) |

## Reproduce the studies

With Python 3.10+ and Node.js 18+ installed, run the following from the repository root. The build, SQL queries and tests work offline. Node runs the checks comparing browser calculations with the Python implementation.

```sh
python portfolio.py --check
python -m http.server 8000 --directory public
```

Open <http://localhost:8000>. To re-fit the two Taiwan repayment models, use the [credit-risk training instructions](projects/credit-risk/README.md#reproduce-the-release). GitHub Actions rebuilds and tests the project on pushes and pull requests.

## Evidence and scope

The [payments source register](projects/payments/data/sources.csv) links UPI data to NPCI and TIPS volumes to the ECB. The [infrastructure register](projects/infrastructure/data/sources.csv) links each mandate to a disclosure or procurement document. The [credit-risk register](projects/credit-risk/data/sources.csv) identifies each reporting perimeter, population and source; [data attributions](projects/credit-risk/NOTICE.md) document reuse conditions.

The evidence cut-offs for these independent studies are 30 November and 1 December 2026. Each case identifies its operating assumptions and stress scenarios. The payments study draws on desk research covering 50 organisations. Interviews remain a fieldwork opportunity. The web apps expose aggregate results. Development was AI-assisted.
