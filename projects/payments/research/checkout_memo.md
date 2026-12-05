# Opportunity memo · UPI at a Spanish tourist checkout

**Buyer** · a Spanish ticketing merchant and its payment provider. **Stage** · desk research and illustrative unit economics.

## Decision

At 600 eligible sessions per month, adding UPI yields an illustrative **€68.40/month** and **35.1 months** of simple payback. A twelve-month target needs at least **918 eligible sessions/month** at the same unit economics. Test one venue where merchants can identify eligible sessions and measure additional completed transactions.

## Evidence and assumptions

NIPL and Lyra document UPI acceptance for Eiffel Tower ticket purchases in France. This is a European example that a Spanish operator can examine. Local demand, payment coverage, commercial terms and merchant readiness must be verified for the proposed venue. [NIPL and Lyra announcement](https://www.lyra.com/in/wp-content/uploads/sites/8/2024/04/UPI-in-France-NIPL-announces-acceptance-of-Unified-Payments-Interface-in-France.pdf)

The base case assumes a four-percentage-point increase in completed orders, €35 per order, a 30% gross margin and €0.15 per additional order. Of 600 eligible sessions, 24 additional orders contribute €248.40 before €180 monthly operating costs. Setup costs €2,400.

The model charges the incremental fee on additional sales only. In a live pilot include any fee difference on customers switching from another tender, calculate margins after refunds and account for integration and foreign-exchange costs borne by the merchant. Measure conversion against a comparable control.

## Sensitivity and decision gate

The conservative case produces **−€117.90/month** and the upside case produces **€441/month**. Re-estimate the conversion lift, eligible traffic and net fees with observed data before committing to a rollout. [Scenario inputs](../data/checkout_scenarios.csv) · [SQL](../sql/analysis.sql)
