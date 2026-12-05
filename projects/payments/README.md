# India–EU Digital Finance & Investment Lab

Independent applied research by Eduardo Paris González · 30 November 2026.

Where could a Spanish bank, fintech or payments provider run a measurable pilot with an Indian partner?

[Open the dashboard](https://india-eu-digital-finance-lab.eduardo232.chatgpt.site/) · [Browse the source](https://india-eu-digital-finance-lab.eduardo232.chatgpt.site/code.html) · [Research checks](research/validation.md)

## Findings

| Measure | UPI · India | TIPS · EUR settlement |
| --- | ---: | ---: |
| October 2026 transactions | 25,466,700,000 | 164,617,034 |
| Q3 vs Q2 change in average daily transactions | +4.67% | +6.26% |

Both systems grew on a calendar-day basis. Each series covers its own network. Sizing a commercial corridor requires provider-level eligible flows. The ECB targeted the first half of 2027 for a TIPS–UPI pilot in its [30 November 2026 interview](https://www.ecb.europa.eu/press/inter/date/2026/html/ecb.in261130~cc79fb101a.en.html).

The [organisation directory](data/entities.csv) documents 50 actors in India (21), Spain (12) and the rest of the EU (17). The source register records the publisher, URL and date checked for each claim. This is a purposive sample of potential counterparties.

## Three pilot decisions

| Pilot | Base net contribution per month | Simple payback | Monthly volume required for 12-month payback |
| --- | ---: | ---: | ---: |
| [Payment reconciliation](research/reconciliation_memo.md) | €800 | 15.0 months | 111,112 eligible payments |
| [UPI at tourist checkouts](research/checkout_memo.md) | €68.40 | 35.1 months | 918 eligible checkout sessions |
| [Consent-based SME applications](research/consent_memo.md) | €705 | 6.4 months | 250 applications |

These are illustrative operating cases. Only the SME preparation base case clears an illustrative 12-month payback screen. It depends on usable consented files and on a lender being able to redeploy the released analyst hours. Each memo specifies evidence capable of changing the decision. Commercial demand, provider participation and cost savings require field validation.

## Reproduce in five minutes

Use Python 3.10+ with the standard library. From this project folder, run:

~~~sh
python build.py
python -m unittest discover -s tests -v
python build.py --check
~~~

Open **docs/index.html** in your browser or serve it locally with **python -m http.server 8000 --directory docs**. Use the arrow keys on the chart to explore each month. The figures and source tables can also be opened directly. All public dashboard interactions work offline.

| File | What to inspect |
| --- | --- |
| [build.py](build.py) | Validates original decimal units, source dates, aligned months, relationships and scenarios. |
| [sql/schema.sql](sql/schema.sql) | Source, observation, organisation and scenario tables with keys and range checks. |
| [sql/analysis.sql](sql/analysis.sql) | Calendar-day averages, adjacent complete quarters and comparable net contributions. |
| [site_report.py](site_report.py) and [web](web/) | Generate the self-contained, accessible public dashboard from the SQL results. |
| [data](data/) | Source values as reported, units, organisation evidence and model assumptions. |
| [tests](tests/) | Regression tests for time periods, units, scenario economics and the published output. |
| [research/validation.md](research/validation.md) | Reproduction check, five record checks and remaining empirical questions. |

The build writes a queryable SQLite database at **.build/lab.sqlite** and the full derived snapshot at **.build/analysis.json**. To explore the three cases in SQLite:

~~~sql
SELECT case_id, units_month, ROUND(net_eur, 2) AS net_eur,
       ROUND(payback_months, 1) AS payback_months
FROM opportunity_economics
WHERE scenario = 'Base'
ORDER BY payback_months;
~~~

## Extending the study

Add evidence to [the source register](data/sources.csv) before adding a counterparty or observation. Report a completed month for both payment systems, then rebuild the dashboard and rerun the tests. Revisit pilot assumptions when measured pilot activity and cost data become available.
