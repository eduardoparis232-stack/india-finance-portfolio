-- Exactly one cutoff per reproducible release. Opening dates are treated as
-- civil dates in India. The source notice determines any intraday deadline.
CREATE VIEW pipeline_register AS
SELECT p.*, s.publisher, s.title AS source_title, s.url AS source_url,
       CASE
         WHEN p.deadline < snap.as_of THEN 'Past closing date'
         WHEN p.deadline = snap.as_of THEN 'Due on cutoff'
         WHEN p.deadline > snap.as_of THEN 'Dated notice'
         WHEN p.category = 'Pipeline' THEN 'Monitor rollout'
         ELSE 'Case study'
       END AS status,
       CAST(julianday(p.deadline) - julianday(snap.as_of) AS INTEGER) AS days_to_deadline
FROM projects AS p
JOIN sources AS s USING (source_id)
CROSS JOIN snapshot AS snap;

CREATE VIEW actor_map AS
SELECT a.organisation, a.role, a.project_id, p.title, a.source_id, s.url AS source_url
FROM participants AS a
JOIN projects AS p USING (project_id)
JOIN sources AS s ON s.source_id = a.source_id;

-- These ratios reconcile published quantities before using a scenario.
-- The contract amounts are management estimates. A budget is an envelope.
CREATE VIEW reference_ratios AS
SELECT 'cms_gross_atm_month' AS ratio,
       g.value * 10000000.0 / (n.value * y.value * 12.0) AS value,
       'INR per ATM-month' AS unit
FROM facts g, facts n, facts y
WHERE g.fact_id='cms_headline' AND n.fact_id='cms_atms' AND y.fact_id='cms_years'
UNION ALL
SELECT 'cms_segment_margin', profit.value / revenue.value, 'fraction'
FROM facts profit, facts revenue
WHERE profit.fact_id='cms_segment_result' AND revenue.fact_id='cms_segment_revenue'
UNION ALL
SELECT 'pacs_cost_per_approved', budget.value * 10000000.0 / n.value, 'INR per approved society'
FROM facts budget, facts n WHERE budget.fact_id='pacs_budget' AND n.fact_id='pacs_approved'
UNION ALL
SELECT 'pacs_coverage', live.value / approved.value, 'fraction'
FROM facts live, facts approved WHERE live.fact_id='pacs_live' AND approved.fact_id='pacs_approved';

-- Independently reconcile the valuation header to the underlying discounted ledger.
CREATE VIEW valuation_reconciliation AS
SELECT v.memo_id, v.scenario, v.delay_years, v.fx_shock, v.npv_cr,
       SUM(c.present_cr) AS npv_from_ledger,
       ABS(v.npv_cr - SUM(c.present_cr)) AS absolute_difference_cr
FROM valuations AS v
JOIN cash_flows AS c USING (memo_id, scenario, delay_years, fx_shock)
GROUP BY v.memo_id, v.scenario, v.delay_years, v.fx_shock;

CREATE VIEW base_case AS
SELECT * FROM valuations WHERE scenario='Base' AND delay_years=0 AND fx_shock=0;
