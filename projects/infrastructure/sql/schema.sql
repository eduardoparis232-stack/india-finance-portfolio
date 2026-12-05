PRAGMA foreign_keys = ON;

CREATE TABLE snapshot (
    as_of TEXT PRIMARY KEY NOT NULL CHECK (date(as_of) = as_of),
    release TEXT NOT NULL
);
CREATE TABLE sources (
    source_id TEXT PRIMARY KEY NOT NULL,
    publisher TEXT NOT NULL, title TEXT NOT NULL, url TEXT NOT NULL,
    locator TEXT NOT NULL
);
CREATE TABLE projects (
    project_id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('Pipeline','Case study')),
    sector TEXT NOT NULL, geography TEXT NOT NULL,
    stage TEXT NOT NULL CHECK (stage IN ('Tender','Expression of interest','Rollout','Signed financing','Awarded contract','Public programme')),
    evidence_date TEXT NOT NULL, deadline TEXT,
    source_id TEXT NOT NULL REFERENCES sources(source_id),
    locator TEXT NOT NULL, documented_scope TEXT NOT NULL,
    spanish_route TEXT NOT NULL, next_check TEXT NOT NULL,
    CHECK (deadline IS NULL OR deadline >= evidence_date),
    CHECK ((stage IN ('Tender','Expression of interest')) = (deadline IS NOT NULL))
);
CREATE TABLE participants (
    project_id TEXT NOT NULL REFERENCES projects(project_id), organisation TEXT NOT NULL,
    role TEXT NOT NULL, source_id TEXT NOT NULL REFERENCES sources(source_id),
    PRIMARY KEY (project_id, organisation, role)
);
CREATE TABLE memos (
    memo_id TEXT PRIMARY KEY NOT NULL, project_id TEXT NOT NULL UNIQUE REFERENCES projects(project_id),
    title TEXT NOT NULL, lens TEXT NOT NULL, question TEXT NOT NULL,
    thesis TEXT NOT NULL, diligence TEXT NOT NULL, impact TEXT NOT NULL, limitation TEXT NOT NULL
);
CREATE TABLE facts (
    fact_id TEXT PRIMARY KEY NOT NULL, memo_id TEXT REFERENCES memos(memo_id),
    label TEXT NOT NULL, value REAL NOT NULL CHECK (value > 0),
    unit TEXT NOT NULL, period TEXT NOT NULL,
    source_id TEXT NOT NULL REFERENCES sources(source_id), locator TEXT NOT NULL
);
CREATE TABLE assumptions (
    memo_id TEXT NOT NULL REFERENCES memos(memo_id),
    parameter TEXT NOT NULL, label TEXT NOT NULL, unit TEXT NOT NULL,
    downside REAL NOT NULL, base REAL NOT NULL, upside REAL NOT NULL,
    source_id TEXT REFERENCES sources(source_id), basis TEXT NOT NULL,
    PRIMARY KEY (memo_id, parameter)
);
CREATE TABLE valuations (
    memo_id TEXT NOT NULL REFERENCES memos(memo_id), scenario TEXT NOT NULL,
    delay_years INTEGER NOT NULL CHECK (delay_years IN (0, 1)),
    fx_shock INTEGER NOT NULL CHECK (fx_shock IN (0, 10, 20)),
    npv_cr REAL NOT NULL, irr REAL, threshold REAL,
    PRIMARY KEY (memo_id, scenario, delay_years, fx_shock)
);
CREATE TABLE cash_flows (
    memo_id TEXT NOT NULL, scenario TEXT NOT NULL, delay_years INTEGER NOT NULL,
    fx_shock INTEGER NOT NULL, year INTEGER NOT NULL CHECK (year >= 0),
    benefit_cr REAL NOT NULL, operating_cost_cr REAL NOT NULL,
    investment_cr REAL NOT NULL, working_capital_cr REAL NOT NULL,
    net_cr REAL NOT NULL, present_cr REAL NOT NULL,
    PRIMARY KEY (memo_id, scenario, delay_years, fx_shock, year),
    FOREIGN KEY (memo_id, scenario, delay_years, fx_shock)
        REFERENCES valuations(memo_id, scenario, delay_years, fx_shock)
);

CREATE TABLE routes (
    route_id TEXT PRIMARY KEY NOT NULL, organisation TEXT NOT NULL,
    project_id TEXT NOT NULL REFERENCES projects(project_id), role TEXT NOT NULL,
    hypothesis TEXT NOT NULL, source_id TEXT NOT NULL REFERENCES sources(source_id)
);
