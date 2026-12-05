PRAGMA foreign_keys = ON;

CREATE TABLE sources (
    source_id TEXT PRIMARY KEY NOT NULL,
    publisher TEXT NOT NULL, title TEXT NOT NULL, url TEXT NOT NULL,
    locator TEXT NOT NULL
);
-- Keep measures from different reporting populations in different series.
CREATE TABLE sectors (
    country TEXT NOT NULL, period TEXT NOT NULL, sector TEXT NOT NULL,
    perimeter TEXT NOT NULL, measure TEXT NOT NULL
        CHECK (measure IN ('Credit outstanding','Doubtful credit','Reported NPL ratio')),
    value REAL NOT NULL CHECK (value >= 0), unit TEXT NOT NULL,
    source_id TEXT NOT NULL REFERENCES sources,
    PRIMARY KEY (country, period, sector, perimeter, measure)
);
CREATE TABLE companies (
    issuer TEXT NOT NULL, country TEXT NOT NULL, period TEXT NOT NULL,
    measure TEXT NOT NULL, value REAL NOT NULL CHECK (value >= 0),
    unit TEXT NOT NULL, perimeter TEXT NOT NULL, source_id TEXT NOT NULL REFERENCES sources,
    PRIMARY KEY (issuer, period, measure, perimeter)
);
CREATE TABLE pd_bands (
    portfolio TEXT NOT NULL, band TEXT NOT NULL, band_order INTEGER NOT NULL,
    obligors INTEGER, defaults INTEGER, average_pd REAL, observed_rate REAL,
    perimeter TEXT NOT NULL, period TEXT NOT NULL, source_id TEXT NOT NULL REFERENCES sources,
    PRIMARY KEY (portfolio, period, band_order)
);
CREATE TABLE inclusion (
    country TEXT NOT NULL, year INTEGER NOT NULL, indicator TEXT NOT NULL,
    dimension TEXT NOT NULL, subgroup TEXT NOT NULL,
    value_pct REAL CHECK (value_pct IS NULL OR value_pct BETWEEN 0 AND 100),
    source_id TEXT NOT NULL REFERENCES sources,
    PRIMARY KEY (country, year, indicator, dimension, subgroup)
);
CREATE TABLE microcredit (
    weeks INTEGER PRIMARY KEY, control_pct REAL NOT NULL,
    effect_pp REAL NOT NULL, se_pp REAL NOT NULL CHECK (se_pp > 0),
    adjusted_pp REAL NOT NULL, adjusted_se REAL NOT NULL CHECK (adjusted_se > 0),
    sample INTEGER NOT NULL, clusters INTEGER NOT NULL, source_id TEXT NOT NULL REFERENCES sources
);
CREATE TABLE providers (
    name TEXT PRIMARY KEY, market TEXT NOT NULL, role TEXT NOT NULL,
    capability TEXT NOT NULL, source_id TEXT NOT NULL REFERENCES sources
);
CREATE TABLE score_bins (
    model TEXT NOT NULL, split TEXT NOT NULL, dimension TEXT NOT NULL, subgroup TEXT NOT NULL,
    bin INTEGER NOT NULL CHECK (bin BETWEEN 0 AND 99), n INTEGER NOT NULL CHECK (n >= 0),
    positives INTEGER NOT NULL CHECK (positives BETWEEN 0 AND n),
    sum_probability REAL NOT NULL CHECK (sum_probability >= 0),
    PRIMARY KEY (model, split, dimension, subgroup, bin)
);
CREATE TABLE forecasts (
    series TEXT NOT NULL, period TEXT NOT NULL, actual_pct REAL NOT NULL,
    last_quarter REAL NOT NULL, trailing_mean REAL NOT NULL, source_id TEXT NOT NULL REFERENCES sources,
    PRIMARY KEY (series, period)
);
CREATE TABLE lender_forecasts (
    period TEXT PRIMARY KEY, training_through TEXT NOT NULL, history_quarters INTEGER NOT NULL,
    training_pairs INTEGER NOT NULL, coefficient REAL NOT NULL, actual REAL NOT NULL,
    ridge REAL NOT NULL, persistence REAL NOT NULL, trailing_mean REAL NOT NULL,
    source_id TEXT NOT NULL REFERENCES sources, CHECK (training_through < period)
);
