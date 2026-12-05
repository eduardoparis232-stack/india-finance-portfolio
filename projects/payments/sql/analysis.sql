CREATE VIEW monthly_activity AS
WITH calendar AS (
    SELECT
        o.*,
        CAST(strftime('%d', date(month || '-01', '+1 month', '-1 day')) AS INTEGER) AS days
    FROM observations AS o
)
SELECT
    c.series_id,
    c.month,
    c.reported_volume,
    s.reported_unit,
    c.transactions,
    c.days,
    1.0 * c.transactions / c.days AS daily_average,
    s.source_id,
    s.source_locator
FROM calendar AS c
JOIN series AS s USING (series_id);

CREATE VIEW quarterly_activity AS
WITH periods AS (
    SELECT *,
        CAST(substr(month, 1, 4) AS INTEGER) AS year,
        1 + (CAST(substr(month, 6, 2) AS INTEGER) - 1) / 3 AS quarter
    FROM monthly_activity
)
SELECT series_id, year, quarter,
    SUM(transactions) AS transactions,
    SUM(days) AS days,
    1.0 * SUM(transactions) / SUM(days) AS daily_average
FROM periods
GROUP BY series_id, year, quarter
HAVING COUNT(*) = 3;

CREATE VIEW quarterly_change AS
SELECT
    current.series_id,
    current.year,
    current.quarter,
    previous.daily_average AS previous_daily_average,
    current.daily_average,
    100.0 * (current.daily_average / previous.daily_average - 1.0) AS change_pct
FROM quarterly_activity AS current
JOIN quarterly_activity AS previous
    ON previous.series_id = current.series_id
    AND previous.year * 4 + previous.quarter = current.year * 4 + current.quarter - 1;

CREATE VIEW entity_directory AS
SELECT
    e.entity_id, e.name, e.region, e.theme, e.role, e.evidence,
    e.source_id, s.title AS source_title, s.url AS source_url, s.checked_on
FROM entities AS e
JOIN sources AS s USING (source_id);

CREATE VIEW pilot_economics AS
WITH unit_cost AS (
    SELECT *,
        exception_share * minutes_per_exception / 60.0
            * hourly_cost_eur * automation_share AS savings_per_payment_eur
    FROM scenarios
),
savings AS (
    SELECT *,
        payments_per_month * savings_per_payment_eur AS gross_monthly_savings_eur
    FROM unit_cost
),
net AS (
    SELECT *,
        gross_monthly_savings_eur - monthly_operating_cost_eur AS net_monthly_savings_eur
    FROM savings
)
SELECT *,
    CASE WHEN net_monthly_savings_eur > 0
        THEN setup_eur / net_monthly_savings_eur
    END AS payback_months,
    CASE WHEN savings_per_payment_eur > 0
        THEN (monthly_operating_cost_eur + setup_eur / 12.0) / savings_per_payment_eur
    END AS payments_per_month_for_12m_payback
FROM net;

-- A unit means a payment, a checkout session or an SME application.
-- A separate unit contribution formula preserves each pilot's economics.
CREATE VIEW opportunity_economics AS
WITH drivers(case_id, scenario, position, units_month, eur_per_unit, setup_eur, fixed_eur) AS (
    SELECT 'reconciliation', scenario, position, payments_per_month,
           savings_per_payment_eur, setup_eur, monthly_operating_cost_eur
    FROM pilot_economics
    UNION ALL
    SELECT 'checkout', scenario, position, sessions,
           lift * (basket_eur * margin_share - fee_per_incremental_sale_eur),
           setup_eur, monthly_cost_eur
    FROM checkout_scenarios
    UNION ALL
    SELECT 'consent', scenario, position, applications,
           usable_share * minutes_saved / 60.0 * hourly_eur, setup_eur, monthly_cost_eur
    FROM consent_scenarios
),
contributions AS (
    SELECT *, units_month * eur_per_unit - fixed_eur AS net_eur FROM drivers
)
SELECT *,
    CASE WHEN net_eur > 0 THEN setup_eur / net_eur END AS payback_months,
    CASE WHEN eur_per_unit > 0 THEN (fixed_eur + setup_eur / 12.0) / eur_per_unit END
        AS units_for_12m
FROM contributions;
