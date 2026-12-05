"""Approximate normal 95% intervals from the published, loan-group-clustered SEs."""

import csv
from pathlib import Path
from statistics import NormalDist

HERE = Path(__file__).resolve().parent
CRITICAL_VALUE = NormalDist().inv_cdf(0.975)


def main():
    with (HERE / "kolkata_table3.csv").open(encoding="utf-8", newline="") as source:
        estimates = list(csv.DictReader(source))
    with (HERE / "kolkata_intervals.csv").open("w", encoding="utf-8", newline="") as output:
        writer = csv.writer(output, lineterminator="\n")
        writer.writerow(("panel", "weeks_after_final_due", "itt_pp", "se_cluster_pp", "lower95_pp", "upper95_pp"))
        for row in estimates:
            estimate = 100 * float(row["itt_difference"])
            error = 100 * float(row["itt_cluster_se"])
            margin = CRITICAL_VALUE * error
            values = (estimate, error, estimate - margin, estimate + margin)
            writer.writerow((row["panel"], row["weeks_after_final_due"], *(f"{value:.4f}" for value in values)))


if __name__ == "__main__":
    main()
