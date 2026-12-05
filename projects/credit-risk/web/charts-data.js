// Each chart uses the same release that powers the English workbench. The sector
// view already matches credit and doubtful balances by period and reporting perimeter.
function chartData(release) {
  function columns(row, names) {
    return names.map((name) => row[name]);
  }

  return {
    books: release.books,
    sources: Object.fromEntries(
      release.sources.map((row) => [
        row.source_id,
        columns(row, ["publisher", "title", "url", "locator"]),
      ]),
    ),
    companies: release.companies.map((row) =>
      columns(row, [
        "issuer",
        "period",
        "measure",
        "value",
        "unit",
        "source_id",
      ]),
    ),
    sectors: release.sectors.map((row) => [
      ...columns(row, [
        "country",
        "sector",
        "period",
        "perimeter",
        "credit",
        "doubtful",
        "npl_pct",
      ]),
      row.risk_source || row.balance_source,
    ]),
    bands: release.bands.map((row) =>
      columns(row, [
        "portfolio",
        "band",
        "band_order",
        "obligors",
        "defaults",
        "average_pd",
        "observed_rate",
      ]),
    ),
    inclusion: release.inclusion.map((row) =>
      columns(row, [
        "country",
        "year",
        "indicator",
        "dimension",
        "subgroup",
        "value_pct",
      ]),
    ),
    trial: release.micro.map((row) =>
      columns(row, [
        "weeks",
        "control_pct",
        "effect_pp",
        "se_pp",
        "adjusted_pp",
        "adjusted_se",
        "sample",
        "clusters",
      ]),
    ),
    bins: release.bins.map((row) => [
      ["logistic", "boosting"].indexOf(row.model),
      ["validation", "test"].indexOf(row.split),
      ["all", "sex", "age"].indexOf(row.dimension),
      ...columns(row, ["subgroup", "bin", "n", "positives", "sum_probability"]),
    ]),
  };
}
