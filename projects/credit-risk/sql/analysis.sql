-- A balance-weighted stock ratio requires both legs from the same reporting universe.
-- An agency's observed GNPA ratio can also be quoted directly without inferring an exposure.
CREATE VIEW sector_snapshot AS
WITH cells AS (
    SELECT country, period, sector, perimeter,
           MAX(CASE WHEN measure='Credit outstanding' THEN value END) AS credit,
           MAX(CASE WHEN measure='Doubtful credit' THEN value END) AS doubtful,
           MAX(CASE WHEN measure='Credit outstanding' THEN unit END) AS balance_unit,
           MAX(CASE WHEN measure='Reported NPL ratio' THEN value END) AS published_pct,
           MAX(CASE WHEN measure='Credit outstanding' THEN source_id END) AS balance_source,
           MAX(CASE WHEN measure IN ('Doubtful credit','Reported NPL ratio') THEN source_id END) AS risk_source
    FROM sectors GROUP BY country, period, sector, perimeter
)
SELECT *, COALESCE(published_pct, 100.0*doubtful/NULLIF(credit,0)) AS npl_pct
FROM cells;

CREATE VIEW forecast_errors AS
SELECT series, COUNT(*) AS forecasts, MIN(period) AS first_target, MAX(period) AS last_target,
       AVG(100.0*ABS(actual_pct-last_quarter)) AS previous_mae_bp,
       AVG(100.0*ABS(actual_pct-trailing_mean)) AS mean_mae_bp
FROM forecasts GROUP BY series;

-- A threshold is the lower edge of a one-percentage-point calibrated score bin.
-- Dimension 'all' already contains every account. Adding sex and age would double count.
CREATE VIEW model_totals AS
SELECT model, split, dimension, subgroup, SUM(n) AS accounts, SUM(positives) AS events,
       1.0*SUM(positives)/NULLIF(SUM(n),0) AS event_rate,
       SUM(sum_probability)/NULLIF(SUM(n),0) AS mean_prediction
FROM score_bins GROUP BY model, split, dimension, subgroup;

CREATE VIEW inclusion_gaps AS
SELECT a.country, a.year, a.indicator, a.dimension, a.subgroup AS group_a,
       b.subgroup AS group_b, a.value_pct AS rate_a, b.value_pct AS rate_b,
       a.value_pct-b.value_pct AS difference_pp
FROM inclusion a JOIN inclusion b USING (country, year, indicator, dimension)
WHERE a.subgroup < b.subgroup;
