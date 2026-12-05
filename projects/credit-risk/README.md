# AI for Financial Risk & Inclusion Lab

Independent portfolio research by Eduardo Paris González. A credit-risk workbench built with Python, SQLite and a static web interface. Release 1.0, 1 December 2026. Project development used AI assistance. The public evidence, data transformations, evaluation and assumptions are included so that each conclusion can be checked independently.

[Open the workbench](https://eduardoparis232-stack.github.io/india-finance-portfolio/credit-risk/) · [Gráficos interactivos](https://eduardoparis232-stack.github.io/india-finance-portfolio/credit-risk/charts.html?tab=modelos) · [Source register](data/sources.csv) · [Data attribution](NOTICE.md)

## Reproduce the release

The site and database rebuild offline with Python 3.10+ and the standard library. NumPy is needed only to fit the two card-repayment models. Release training used Python 3.13.14 and NumPy 2.5.2.

```bash
python prepare.py
python build.py
python -m unittest discover -s tests -v
python build.py --check
python query.py forecast
python -m http.server 8000 --directory docs
```

Open the [workbench](http://localhost:8000), [interactive charts in Spanish](http://localhost:8000/charts.html) or [interview guide](http://localhost:8000/defensa.html). For a full model re-fit, install the optional dependency, train and rebuild:

```bash
python -m pip install -r requirements.txt
python model/train.py
python build.py
```

The raw UCI input is included under its licence. The training script checks the uncompressed SHA-256. The ID-hash partitions and model hyperparameters are fixed in the script. Different numerical libraries can produce small floating-point differences. With Node installed, the tests compare browser and Python risk calculations.

## What the evidence supports

| Question | Unit and method | Reproduced finding |
|---|---|---|
| Did asset quality recover at CreditAccess Grameen? | 15 issuer quarters. Compare the same GNPA definition through time. | The reported stock ratio moved from 4.76% in March 2025 to 1.79% in September 2026. PAR >90 days was 1.11% at the latter date. |
| Does trend fitting help forecast that Indian lender? | One-step expanding-window ridge on prior quarterly GNPA changes. Eight initial periods. Three methods evaluated on the same seven quarters. | MAE: 70.23 bp for ridge, 64.57 bp for persistence and 126.93 bp for the four-quarter mean. Across the longer 11-quarter comparison available to the two simple methods, MAE was 68.55 and 122.14 bp respectively. |
| Can relative account risk be ranked? | Taiwan UCI credit-card cohort. 30,000 clients, 6,636 following-month defaults. | On 4,500 held-out accounts, ROC AUC is 0.756 for logistic regression and 0.779 for boosted trees. Brier scores are 0.139 and 0.134. The population and outcome period limit transfer. |
| How does a real bank backtest PD? | 24 non-overlapping rows across two Santander retail memo classes from 2025 EU CR9. | In one other-retail band, 4,682 defaults among 610,549 obligors give 0.77%, compared with 0.13% average PD. The perimeter is the global prudential group. |
| Who has access, and what happens if repayment is deferred? | Global Findex country estimates and a separate randomised loan-contract study in Kolkata. | Findex records 89.02% account ownership among Indian adults in 2024. The strata-adjusted Kolkata effect on unpaid loans at 24 weeks after final maturity was +6.96 pp (clustered SE 2.80). |

## Four consoles

**Portfolio** follows CreditAccess Grameen, standalone HDFC Bank and ICICI Bank and the national sector evidence. Select a market and observation date to view the history available in that selection. Banco de España credit balances and doubtful stocks span 38 quarters. The four RBI GNPA series span 12 semiannual dates. The separate outstanding-credit sample contains ten dates and a different set of reporting institutions. Some RBI observations are provisional. A break in September 2023 marks expanded risk-series coverage. Sums across the Spanish Services total and its Trade & repairs component would count some loans twice.

**Stress tests** expose the drawn and unused portions of each credit line, CCF, PD, LGD, concentration limit, loss budget and sector-specific shock. All amounts within a portfolio use one base unit. Under a fixed EAD and LGD, reverse stress solves for the common in-scope PD that reaches the loss budget. Books and shocks are assumptions. Presets and edited inputs travel in the view URL. Baseline, adverse and severe use additive shocks in percentage points, clipped to valid rates. No probability is inferred by treating a GNPA stock as a flow.

**Model audit** opens on an Indian issuer. Select the Taiwan benchmark for an individual repayment model or Banco Santander for a real banking disclosure. The card model uses ten pre-outcome inputs and excludes ID, recorded sex, age, education and marital status from its predictors. A deterministic, outcome-stratified 60/10/15/15 partition yields separate training, calibration, policy-validation and test samples. The logistic model uses L2 regularisation. The alternative fits 120 gradient-boosted decision stumps. Each is sigmoid-calibrated. ROC AUC and average precision use individual scores, with ties handled together. Brier error uses individual probabilities. The public slider uses integer probability cutoffs and one-point histograms. Selection minimises weighted classification error within capacity. The locked test policy uses only validation scores, capacity 100/1,000 and costs 5:1. Even this locked policy is a demonstration on a single historical cohort. Age/sex audits report group denominators and Wilson intervals. Unmeasured confounding, selective populations, long-run stability and calibration in India or Spain remain open.

**Inclusion** compares seven marginal Findex dimensions, with the original 91 missing country/wave/group cells retained. The Kolkata experiment randomised 169 five-woman groups and reports loan outcomes among 845 borrowers. Confidence intervals use reported standard errors clustered at group level. The release recomputes intervals from published Table 3. It does not derive Indian individual default predictions from the Findex survey.

## Explore the files

| Path | Use |
|---|---|
| `evidence/` | Dated original numerical extracts, extractors and source notes by institution. |
| `prepare.py`, `research.py` | Read original units, assign scope and source IDs, enforce relationships and generate SQLite. |
| `sql/schema.sql`, `sql/analysis.sql` | Relational contract, sector ratios from matched balances, forecasting errors, group totals and survey gaps. |
| `lender_model.py`, `forecast.py` | Indian issuer walk-forward ridge regression and time-series baselines. |
| `model/train.py`, `model/input/` | Documented Taiwan inputs, transformations, estimators and calibration. |
| `data/model/` | Fitted parameters, input effects, validation/test scores by group, full-score metrics. |
| `stress.py`, `audit.py` | Expected loss, reverse stress, validation-only threshold selection and uncertainty. |
| `web/`, `tests/` | Accessible static application, regression checks and browser/Python parity. |
| `docs/research.sqlite` | Complete normalised data and model histograms. Open locally in SQLite or DB Browser. |
| `docs/` | Site ready to host on GitHub Pages with relative links and no API keys. |

The Spanish chart console and English workbench use the same generated data payload. The filters, stress assumptions and selected model in the chart console can be shared through its URL. The CSV export respects the active view.

## Data attribution

Fuente: Elaboración propia con datos extraídos del sitio web del Banco de España (www.bde.es). Ediciones de septiembre de 2020, marzo de 2023 y octubre de 2026. UCI and Global Findex data are attributed under CC BY 4.0. Issuer figures and research-paper estimates carry links to their primary disclosures. See [NOTICE.md](NOTICE.md) for individual attributions and reuse terms.
