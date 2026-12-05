"""Build the India/Spain aggregate panel from World Bank Global Findex (source 28)."""

import argparse
import csv
import hashlib
import json
from pathlib import Path
from urllib.request import Request, urlopen


HERE = Path(__file__).resolve().parent
SURVEY_YEARS = (2011, 2014, 2017, 2021, 2024)
ECONOMIES = ("ESP", "IND")
INDICATORS = {"account.t.d": "account", "fin22a.22a1.22g.d": "borrowed_formally"}
GROUPS = {
    "": ("total", "all"),
    "1": ("sex", "women"),
    "2": ("sex", "men"),
    "3": ("age", "15_24"),
    "4": ("age", "25_plus"),
    "5": ("education", "primary_or_less"),
    "6": ("education", "secondary_or_more"),
    "7": ("income", "poorest_40"),
    "8": ("income", "richest_60"),
    "9": ("residence", "rural"),
    "10": ("residence", "urban"),
    "11": ("labour_force", "outside"),
    "12": ("labour_force", "inside"),
}
COLUMNS = ("iso3", "year", "indicator", "dimension", "group", "value_pct", "status", "series_id")


def api_url(base):
    series = ";".join(series_id(base, suffix) for suffix in GROUPS)
    return (
        f"https://api.worldbank.org/v2/country/IND;ESP/indicator/{series}"
        "?source=28&date=2011:2024&format=json&per_page=300"
    )


def series_id(base, suffix):
    return f"{base}.{suffix}" if suffix else base


def read_api():
    documents = {}
    for base in INDICATORS:
        url = api_url(base)
        request = Request(url, headers={"User-Agent": "Global-Findex-portfolio-reproduction/1.0"})
        with urlopen(request, timeout=60) as response:
            documents[base] = {"url": url, "response": json.load(response)}
    return documents


def make_rows(documents):
    for base, indicator in INDICATORS.items():
        page, observations = documents[base]["response"]
        if int(page["pages"]) != 1 or int(page["total"]) != len(observations):
            raise ValueError(f"Incomplete World Bank response for {base}")
        source = {}
        for record in observations:
            key = (record["country"]["id"], int(record["date"]), record["indicator"]["id"])
            if key in source:
                raise ValueError(f"Duplicate observation: {key}")
            source[key] = record["value"]
        for iso3 in ECONOMIES:
            for year in SURVEY_YEARS:
                for suffix, (dimension, group) in GROUPS.items():
                    code = series_id(base, suffix)
                    value = source[(iso3, year, code)]
                    if value is not None and not 0 <= value <= 100:
                        raise ValueError(f"Unexpected percentage for {iso3} {year} {code}: {value}")
                    yield (
                        iso3, year, indicator, dimension, group,
                        value, "reported" if value is not None else "not_reported", code
                    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh", action="store_true", help="Fetch the two official endpoint responses")
    parser.add_argument("--snapshot", type=Path, default=HERE / "findex_api_snapshot.json")
    parser.add_argument("--out", type=Path, default=HERE / "findex_ind_esp.csv")
    args = parser.parse_args()
    raw = read_api() if args.refresh else json.loads(args.snapshot.read_text(encoding="utf-8"))
    rows = list(make_rows(raw))
    if args.refresh:
        args.snapshot.write_text(json.dumps(raw, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    with args.out.open("w", encoding="utf-8", newline="") as output:
        writer = csv.writer(output, lineterminator="\n")
        writer.writerow(COLUMNS)
        writer.writerows(rows)
    observed = sum(row[6] == "reported" for row in rows)
    print(f"{len(rows)} cells, {observed} reported; SHA256 {hashlib.sha256(args.out.read_bytes()).hexdigest()}")


if __name__ == "__main__":
    main()
