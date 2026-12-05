# Evidence and reproducibility review

**Independent study · 30 November 2026.** All business assumptions are illustrative. The published material draws on public documents. No interviews have been conducted for this release.

## Rebuild one finding from the sources

1. In [NPCI’s FY 2026–27 table](https://www.npci.org.in/product/upi/product-statistics?financialYear=2026-27), use the UPI volume column in millions. For April–June the reported values are 22,346.80, 23,201.93 and 22,716.07. For July–September they are 23,658.35, 24,508.96 and 24,068.38.
2. The quarterly sums are 68,264.80 million and 72,235.69 million. Divide by 91 and 92 calendar days respectively. The percentage change is **+4.67%**. This removes the effect of the longer third quarter.
3. In the [ECB TARGET table](https://www.ecb.europa.eu/stats/payment_statistics/large_value_payment_systems/html/26_table1.en.html), select euro payments, TIPS dedicated cash accounts, total volume. Divide quarterly totals of 427,438,834 and 459,193,894 by 91 and 92 days, respectively. The percentage change is **+6.26%**. The October total of 164,617,034 provides an additional check.
4. Run **python build.py**, query **quarterly_change** in **.build/lab.sqlite** and compare both results. The October data point appears in the monthly chart. October alone cannot support a Q4 growth figure.

## Five directory records checked against their publishers

| Organisation | Scope of the check | Source |
| --- | --- | --- |
| NPCI | Publishes the monthly UPI transaction series for India. | [Product statistics](https://www.npci.org.in/product/upi/product-statistics?financialYear=2026-27) |
| Iberpay | Documents the Spanish instant transfer service and its TIPS connection. | [Iberpay instant transfers](https://www.iberpay.com/es/pagos/productos-del-snce/transferencias-instantaneas/) |
| Cookiejar Technologies | Sahamati identifies Cookiejar as the company behind the Finvu account aggregator. | [Directory of operating aggregators](https://sahamati.org.in/account-aggregators-in-india/) |
| Revolut Bank UAB | EBA CLEARING names the bank in its RT1 SCT Inst participant list. | [RT1 participants](https://www.ebaclearing.eu/services-instant-payments/rt1-sct-inst/participants/) |
| Lyra | NIPL and Lyra describe the UPI ticket-payment deployment in France. | [Joint announcement](https://www.lyra.com/in/wp-content/uploads/sites/8/2024/04/UPI-in-France-NIPL-announces-acceptance-of-Unified-Payments-Interface-in-France.pdf) |

Spain has its own market filter. The “EU (other)” filter contains European institutions and EU entities outside Spain. Each record has one primary topic to make browsing predictable. The snapshot uses first-party statements with different reference dates, including NPCI’s dated bank-member table. These records establish documented roles only.

## Rules for an August 2027 evidence release

Use the following decision rule when replacing illustrative inputs. Record dates, eligible populations, observed counts and permission to publish aggregates. Retain the original input snapshot and the code version. A measured change must be reproducible by another reader.

| Pilot | Evidence to collect | Decision variable |
| --- | --- | --- |
| Reconciliation | Sample eligible payment exceptions and time manual handling. Confirm implementation and recurring cost with a provider. | Actual volume, minutes saved and recoverable labour cost. |
| Merchant acceptance | Compare eligible checkout sessions with a control. Reconcile substitution, refunds and actual net fees. | Incremental contribution per eligible session. |
| SME file preparation | Observe consent, completeness, time per file and the time usable for other work. Confirm local operating and data access arrangements. | Usable-file share and minutes released per application. |

Evaluate the conservative case alongside the base case. Confirm whether a 12-month payback target is suitable for the intended buyer. Publish approved aggregate results when field evidence is available.
