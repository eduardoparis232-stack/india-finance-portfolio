# Opportunity memo · Payment reconciliation for Spanish PSPs

**Research stage.** Commercial hypothesis. The operating case uses explicit illustrative assumptions.

## Proposition

Test a reconciliation product for Spanish payment service providers serving merchants with India-facing payment flows. A pilot would match merchant orders to payment and settlement records, expose unresolved exceptions and let an operations analyst review a small queue.

## Evidence and open questions

| Evidence | Implication for the research |
| --- | --- |
| The ECB describes the TIPS–UPI connection as in realisation and its October 2026 briefing lists a planned H1 2027 pilot. [ECB status and briefing](https://www.ecb.europa.eu/paym/target/tips/crossborder/html/index.en.html) | Implementation and the actual pilot design are evidence milestones. Confirm eligible flows, participants and the availability of usable settlement records. |
| NPCI and the ECB publish operating activity in their respective systems. [NPCI](https://www.npci.org.in/product/upi/product-statistics?financialYear=2026-27) · [ECB TARGET statistics](https://www.ecb.europa.eu/stats/payment_statistics/large_value_payment_systems/html/26_table1.en.html) | Use the metrics to understand the payment rails. Estimate addressable payment traffic using approved corridor or provider data. |
| Iberpay documents instant transfers in Spain and connectivity to TIPS. [Iberpay](https://www.iberpay.com/es/pagos/productos-del-snce/transferencias-instantaneas/) | Include a Spanish PSP or its settlement partner when interviewing for operational requirements. Treat participation and product fit as questions to validate. |

## Pilot economics

**Monthly gross operating savings** equal monthly payments × share of manual exceptions × handling minutes ÷ 60 × loaded labour cost per hour × recoverable share of manual work.

**Monthly net operating savings** deduct recurring product cost. **Payback** divides the one-off setup cost by positive monthly net savings. The **12-month volume threshold** divides the sum of recurring monthly cost and one twelfth of setup cost by the operating savings per payment. The dashboard rounds the threshold up to the next whole payment.

| Base assumption | Value |
| --- | ---: |
| Payments per month | 100,000 |
| Manual exception rate | 1.0% |
| Handling time | 6 min |
| Staff cost | €30/h |
| Share of work saved | 60% |
| Setup cost | €12,000 |
| Monthly product cost | €1,000 |

This yields **€800 per month** in net operating savings, **15 months** of simple payback and a **111,112-payment monthly threshold** for 12-month payback. Change the inputs in **data/scenarios.csv** and run the build to reproduce the sensitivities. For a full investment case, estimate implementation and risk costs, including compliance, funding and fraud, under the actual proposed operating model.

## Evidence to collect for a pilot decision

1. Interview a Spanish PSP, an India-facing merchant and a settlement or banking partner. Request measured payment volumes, exceptions per 1,000 payments and handling time. Record the date, scope and sharing permissions for each item.
2. Obtain a redacted or synthetic sample with realistic identifiers and failure modes. Verify the availability of merchant order references, end-to-end payment identifiers and timestamps across both legs.
3. Record the acceptance thresholds before the pilot. Evaluate match precision, cases needing review, time saved, one-off integration cost and monthly support cost. Keep an audit trail of assumptions and their evidence.
4. Advance if the workflow is confirmed, the eligible volume supports the agreed payback target, and the relevant partners confirm technical and operational feasibility. Record unresolved assumptions for a later review.
