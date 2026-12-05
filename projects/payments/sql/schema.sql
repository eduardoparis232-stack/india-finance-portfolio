PRAGMA foreign_keys = ON;

CREATE TABLE sources (
    source_id TEXT PRIMARY KEY NOT NULL,
    organization TEXT NOT NULL,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    checked_on TEXT NOT NULL
);

CREATE TABLE series (
    series_id TEXT PRIMARY KEY NOT NULL,
    short_label TEXT NOT NULL,
    scope_label TEXT NOT NULL,
    description TEXT NOT NULL,
    source_id TEXT NOT NULL REFERENCES sources(source_id),
    source_locator TEXT NOT NULL,
    reported_unit TEXT NOT NULL,
    unit_multiplier INTEGER NOT NULL,
    CHECK (
        (reported_unit = 'million_transactions' AND unit_multiplier = 1000000) OR
        (reported_unit = 'transactions' AND unit_multiplier = 1)
    )
);

CREATE TABLE observations (
    series_id TEXT NOT NULL REFERENCES series(series_id),
    month TEXT NOT NULL,
    reported_volume TEXT NOT NULL,
    transactions INTEGER NOT NULL CHECK (transactions > 0),
    PRIMARY KEY (series_id, month)
);

CREATE TABLE entities (
    entity_id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    region TEXT NOT NULL CHECK (region IN ('India', 'EU', 'Spain')),
    theme TEXT NOT NULL CHECK (theme IN ('Instant payments', 'Open finance', 'Cross-border')),
    role TEXT NOT NULL,
    evidence TEXT NOT NULL,
    source_id TEXT NOT NULL REFERENCES sources(source_id)
);

CREATE TABLE scenarios (
    scenario TEXT PRIMARY KEY NOT NULL,
    position INTEGER NOT NULL UNIQUE CHECK (position > 0),
    payments_per_month INTEGER NOT NULL CHECK (payments_per_month > 0),
    exception_share REAL NOT NULL CHECK (exception_share BETWEEN 0 AND 1),
    minutes_per_exception REAL NOT NULL CHECK (minutes_per_exception > 0),
    hourly_cost_eur REAL NOT NULL CHECK (hourly_cost_eur > 0),
    automation_share REAL NOT NULL CHECK (automation_share BETWEEN 0 AND 1),
    setup_eur REAL NOT NULL CHECK (setup_eur >= 0),
    monthly_operating_cost_eur REAL NOT NULL CHECK (monthly_operating_cost_eur >= 0)
);

CREATE TABLE cases (
    case_id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL, buyer TEXT NOT NULL, question TEXT NOT NULL,
    evidence TEXT NOT NULL, source_id TEXT NOT NULL REFERENCES sources(source_id),
    decision TEXT NOT NULL, units TEXT NOT NULL
);

CREATE TABLE checkout_scenarios (
    scenario TEXT PRIMARY KEY NOT NULL REFERENCES scenarios(scenario),
    position INTEGER NOT NULL UNIQUE CHECK (position > 0),
    sessions INTEGER NOT NULL CHECK (sessions > 0),
    lift REAL NOT NULL CHECK (lift BETWEEN 0 AND 1),
    basket_eur REAL NOT NULL CHECK (basket_eur > 0),
    margin_share REAL NOT NULL CHECK (margin_share BETWEEN 0 AND 1),
    fee_per_incremental_sale_eur REAL NOT NULL CHECK (fee_per_incremental_sale_eur >= 0),
    setup_eur REAL NOT NULL CHECK (setup_eur >= 0),
    monthly_cost_eur REAL NOT NULL CHECK (monthly_cost_eur >= 0)
);

CREATE TABLE consent_scenarios (
    scenario TEXT PRIMARY KEY NOT NULL REFERENCES scenarios(scenario),
    position INTEGER NOT NULL UNIQUE CHECK (position > 0),
    applications INTEGER NOT NULL CHECK (applications > 0),
    usable_share REAL NOT NULL CHECK (usable_share BETWEEN 0 AND 1),
    minutes_saved REAL NOT NULL CHECK (minutes_saved > 0),
    hourly_eur REAL NOT NULL CHECK (hourly_eur > 0),
    setup_eur REAL NOT NULL CHECK (setup_eur >= 0),
    monthly_cost_eur REAL NOT NULL CHECK (monthly_cost_eur >= 0)
);
