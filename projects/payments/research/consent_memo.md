# Opportunity memo · Consent-based SME file preparation

**Buyer** · an Indian lender evaluating a workflow with a Spanish fintech vendor. **Stage** · desk research and illustrative unit economics.

## Decision

The base case releases an estimated **€705/month** after recurring costs and repays setup in **6.4 months**. It meets a twelve-month target from **250 applications/month** under the stated assumptions. The next test is whether the lender can obtain complete consented records and redeploy the analyst time saved.

## Evidence and assumptions

India’s Department of Financial Services describes consent-based transfers via Account Aggregators and regulated financial information users. ReBIT publishes technical specifications. A prototype can initially use synthetic records and test a local workflow with a willing lender. Data eligibility, consent scope and withdrawal must be confirmed with the local partner. [Government framework](https://financialservices.gov.in/account-aggregator-framework) · [ReBIT specifications](https://api.rebit.org.in/spec/iopaa)

Assume 350 eligible applications per month, a usable-file share of 55%, 12 minutes released per usable file and €30/hour of recoverable staff capacity. The model yields 38.5 hours and €1,155 of monthly capacity value before €450 recurring costs. Setup is €4,500. Capacity value becomes cash savings only if the lender reduces costs or can use the capacity productively. Credit approval, default prediction and underwriting outcomes are outside this cost model.

## Sensitivity and decision gate

The conservative case produces **−€240/month** and the upside case produces **€2,700/month**. Record processing minutes, usable-file share, rework, integration costs and ongoing data-access charges with a local lender. Obtain evidence of capacity reallocation before advancing. [Scenario inputs](../data/consent_scenarios.csv) · [SQL](../sql/analysis.sql)
