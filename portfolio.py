"""Reproduce the three studies and assemble the site served by GitHub Pages."""
import argparse
import os
import shutil
import sqlite3
import subprocess
import sys
from contextlib import closing
from html.parser import HTMLParser
from pathlib import Path
from string import Template
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
PROJECTS = ROOT / "projects"
STUDIES = ("payments", "infrastructure", "credit-risk")
PUBLIC = ROOT / "public"
DEFAULT_REPOSITORY = "https://github.com/eduardoparis232-stack/india-finance-portfolio"


def run(slug, *arguments):
    subprocess.run([sys.executable, *arguments], cwd=PROJECTS / slug, check=True)


def one_row(database, query):
    with closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True)) as connection:
        row = connection.execute(query).fetchone()
        if row is None or any(value is None for value in row):
            raise ValueError(f"Missing landing-page measure in {database.name}")
        return row


def landing_values():
    payback, = one_row(PROJECTS / "payments/.build/lab.sqlite", """
        SELECT payback_months FROM opportunity_economics
        WHERE case_id = 'consent' AND scenario = 'Base'
    """)
    base, downside = one_row(PROJECTS / "infrastructure/docs/research.sqlite", """
        SELECT MAX(CASE WHEN scenario = 'Base' THEN npv_cr END),
               MAX(CASE WHEN scenario = 'Downside' THEN npv_cr END)
        FROM valuations WHERE memo_id = 'cms' AND delay_years = 0 AND fx_shock = 0
    """)
    persistence, ridge, periods = one_row(PROJECTS / "credit-risk/docs/research.sqlite", """
        SELECT AVG(ABS(actual - persistence)) * 100,
               AVG(ABS(actual - ridge)) * 100, COUNT(*)
        FROM lender_forecasts
    """)
    return {
        "payback": f"{payback:.1f}", "npv": f"{base:.2f}", "downside": f"{downside:.2f}",
        "persistence": f"{persistence:.2f}", "ridge": f"{ridge:.2f}", "periods": str(periods),
    }


class PageLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []

    def handle_starttag(self, tag, attrs):
        self.urls.extend(value for key, value in attrs if key in {"href", "src"} and value)


def check_local_links():
    pages = sorted(PUBLIC.rglob("*.html"))
    for page in pages:
        links = PageLinks()
        links.feed(page.read_text(encoding="utf-8"))
        for value in links.urls:
            url = urlsplit(value)
            if url.scheme or url.netloc or not url.path:
                continue
            target = (page.parent / unquote(url.path)).resolve()
            if target.is_dir():
                target = target / "index.html"
            if not target.is_relative_to(PUBLIC) or not target.is_file():
                raise ValueError(f"{page.relative_to(PUBLIC)} has an invalid local link: {value}")
    print(f"Checked local links and assets on {len(pages)} HTML pages.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Run each project's tests and check its generated files.")
    args = parser.parse_args()
    for slug in STUDIES:
        print(f"Building {slug}", flush=True)
        if slug == "credit-risk":
            run(slug, "prepare.py")
        run(slug, "build.py")
        if args.check:
            run(slug, "-m", "unittest", "discover", "-s", "tests", "-v")
            run(slug, "build.py", "--check")

    PUBLIC.mkdir(exist_ok=True)
    for slug in STUDIES:
        shutil.copytree(PROJECTS / slug / "docs", PUBLIC / slug, dirs_exist_ok=True)

    repo = os.environ.get("GITHUB_REPOSITORY")
    repo_url = "https://github.com/" + repo if repo else DEFAULT_REPOSITORY
    template = Template((ROOT / "web/index.html").read_text(encoding="utf-8"))
    (PUBLIC / "index.html").write_text(template.substitute(landing_values(), repository=repo_url), encoding="utf-8")
    shutil.copyfile(ROOT / "web/portfolio.css", PUBLIC / "portfolio.css")
    (PUBLIC / ".nojekyll").touch()
    if args.check:
        check_local_links()
    print("Portfolio ready in public/")


if __name__ == "__main__":
    main()
