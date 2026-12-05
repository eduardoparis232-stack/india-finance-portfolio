function studio(D, A, Plot) {
  "use strict";
  const root = document.getElementById("risk-inclusion-studio");
  const dom = (s) => root.querySelector(s),
    esc = (v) =>
      String(v ?? "").replace(
        /[&<>"']/g,
        (c) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[c],
      );
  const nf = (v, d = 2) =>
    v == null || !Number.isFinite(v)
      ? "—"
      : v.toLocaleString("es-ES", {
          minimumFractionDigits: d,
          maximumFractionDigits: d,
        });
  const per = (v) => (v == null ? "—" : nf(v) + " %"),
    money = (x, unit) =>
      unit === "EUR million" ? nf(x * 1e6, 0) + " €" : nf(x) + " ₹ cr";
  const unique = (a) => [...new Set(a)],
    sorted = (a) =>
      a.slice().sort((u, v) => String(u).localeCompare(String(v)));
  const countries = { India: "India", Spain: "España" },
    months = (d) =>
      new Date(d + "T12:00:00Z")
        .toLocaleDateString("es-ES", {
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        })
        .replace(".", "");
  const fullDate = (d) =>
    new Date(d + "T12:00:00Z")
      .toLocaleDateString("es-ES", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
      .replace(".", "");
  const tally = (k, items, def) => (items.includes(state[k]) ? state[k] : def);
  const num = (k, val, min, max) =>
    state[k] !== undefined &&
    state[k] !== "" &&
    Number.isFinite(+state[k]) &&
    +state[k] >= min &&
    +state[k] <= max
      ? +state[k]
      : val;
  const sum = (arr, f) => arr.reduce((a, v) => a + f(v), 0);
  const source = (id, label) => {
    const s = D.sources[id];
    return s
      ? `<a href="${esc(s[2])}" rel="noopener" target="_blank">${esc(label || s[0])} ↗</a>`
      : "";
  };
  const labels = {
    account: "Cuenta financiera",
    borrowed_formally: "Crédito formal",
    total: "Total",
    sex: "Sexo",
    age: "Edad",
    education: "Educación",
    income: "Renta",
    residence: "Residencia",
    labour_force: "Actividad laboral",
    all: "Población de 15 años o más",
    women: "Mujeres",
    men: "Hombres",
    "15_24": "15–24 años",
    "25_plus": "25 años o más",
    primary_or_less: "Primaria o inferior",
    secondary_or_more: "Secundaria o superior",
    poorest_40: "40 % con menor renta",
    richest_60: "60 % con mayor renta",
    rural: "Rural",
    urban: "Urbana",
    inside: "En la fuerza laboral",
    outside: "Fuera de la fuerza laboral",
    Agriculture: "Agricultura",
    Industry: "Industria",
    Services: "Servicios",
    "Personal loans": "Préstamos personales",
    "All productive activities": "Actividades productivas",
    "Trade & repairs": "Comercio y reparaciones",
    Construction: "Construcción",
  };
  const shown = (k) => labels[k] || k;
  function options(key, title, items, chosen) {
    const opts = items.map((v) => (Array.isArray(v) ? v : [v, shown(v)]));
    return `<label class="risk-field">${esc(title)}<select class="form-select" data-k="${esc(key)}">${opts.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(chosen) ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  }
  function input(key, label, v, min = 0, max = 100, step = "any") {
    return `<label class="risk-field">${esc(label)}<input class="form-control" type="number" data-k="${esc(key)}" min="${min}" max="${max}" step="${step}" value="${esc(v)}" required></label>`;
  }
  function kpi(a, b, c) {
    return `<div><span>${esc(a)}</span><strong>${esc(b)}</strong><small>${esc(c)}</small></div>`;
  }
  const rowSet = (items) => `<div class="risk-metrics">${items.join("")}</div>`;
  const table = (heads, rows) =>
    `<div class="table-responsive"><table class="table table-sm"><thead><tr>${heads.map((v) => `<th scope="col">${esc(v)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((v) => `<td>${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  let state = {},
    liveChart = null,
    exportRows = null,
    stressLive = null,
    exportName = "datos-filtrados";
  const tabs = {
    cartera: "Carteras",
    estres: "Estrés",
    modelos: "Modelos",
    inclusion: "Inclusión",
  };
  function clean(obj) {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return {};
    const rest = {};
    for (const [k, v] of Object.entries(obj)) {
      if (
        /^[a-z][A-Za-z0-9]{0,20}$/.test(k) &&
        typeof v === "string" &&
        v.length <= 400
      )
        rest[k] = v;
    }
    return rest;
  }
  state = clean(Object.fromEntries(new URLSearchParams(location.search)));
  function save() {
    const url = new URL(location.href);
    url.search = new URLSearchParams(state).toString();
    if (location.protocol !== "file:") history.replaceState(null, "", url);
  }
  function change(update, reset = false, persist = true) {
    state = { ...(reset ? {} : state), ...update };
    for (const k of Object.keys(state)) if (state[k] === null) delete state[k];
    if (persist) save();
    render();
  }
  function chart(spec) {
    liveChart = spec;
    return `<figure class="risk-figure"><figcaption><h3>${esc(spec.title)}</h3><p>${esc(spec.caption || "")}</p></figcaption><div class="risk-legend">${spec.series.map((x, j) => `<button type="button" data-series="${j}" aria-pressed="true"><i class="sw-${j % 3}"></i>${esc(x.name)}</button>`).join("")}</div><svg role="img" aria-label="${esc(spec.title)}"></svg><div class="point-read"></div><label class="risk-cursor">Observación<input class="form-range" type="range" data-observation min="0" max="${spec.x.length - 1}" value="${spec.x.length - 1}" aria-label="Elegir la observación del gráfico"></label></figure>`;
  }
  function listData(headers, rows) {
    exportRows = [headers, ...rows];
    return `<details><summary>Ver datos del gráfico</summary>${table(headers, rows)}</details>`;
  }
  function timed(title, cap, unit, dates, series, format = per) {
    return chart({
      title,
      caption: cap,
      unit,
      x: dates.map((d) => Date.parse(d)),
      labels: dates.map(fullDate),
      tick: (i) => months(dates[i]),
      series,
      format,
      axis: (v) =>
        Math.abs(v) >= 100000
          ? nf(v / 1e6, 1) + " M"
          : Math.abs(v) >= 1000
            ? nf(v / 1000, 0) + " k"
            : nf(v, v !== Math.round(v) ? 1 : 0),
    });
  }
  function portfolio() {
    const books = [
        "CreditAccess Grameen",
        "HDFC Bank",
        "ICICI Bank",
        "RBI · India",
        "Banco de España",
      ],
      book = tally("issuer", books, books[0]),
      ind = book === "RBI · India",
      es = book === "Banco de España";
    let fields = options("issuer", "Entidad o mercado", books, book),
      dates,
      cs,
      series,
      unit,
      headline,
      sub,
      sourceId,
      perimeter,
      side,
      at,
      rows,
      values,
      balance = false,
      scopeRows = null;
    if (!ind && !es) {
      const list = D.companies.filter((r) => r[0] === book),
        micro = book === books[0];
      const modes = micro
        ? [
            ["risk", "Riesgo · GNPA y PAR90"],
            ["volume", "Cartera y desembolsos"],
          ]
        : [
            ["risk", "Ratio GNPA"],
            ["volume", "Crédito bruto y saldo dudoso"],
          ];
      const measure = tally(
        "pm",
        modes.map((r) => r[0]),
        "risk",
      );
      balance = measure === "volume";
      fields += options("pm", "Variable", modes, measure);
      const available = sorted(unique(list.map((r) => r[1])));
      at = tally("to", available, available.at(-1));
      dates = available.filter((d) => d <= at);
      const get = (d, keys) =>
        list.find((r) => r[1] === d && keys.includes(r[2]))?.[3] ?? null;
      const make = (title, keys) => ({
        name: title,
        v: dates.map((d) => get(d, keys)),
      });
      series = balance
        ? micro
          ? [
              make("Cartera GLP / AUM", ["GLP", "AUM"]),
              make("Desembolsos trimestrales", ["Quarterly disbursements"]),
            ]
          : [
              make("Crédito bruto", ["Gross advances"]),
              make("Saldo dudoso", ["Gross NPA balance"]),
            ]
        : [
            make("GNPA", ["Gross NPA ratio"]),
            ...(micro
              ? [make("PAR >90 días", ["Portfolio at risk >90 days"])]
              : []),
          ];
      if (micro && balance) series[0].breaks = [dates.indexOf("2026-03-31")];
      unit = balance ? "₹ crore" : "Porcentaje";
      sourceId = list.find(
        (r) =>
          r[1] === at &&
          r[2] === (balance && !micro ? "Gross advances" : "Gross NPA ratio"),
      )?.[5];
      perimeter = micro
        ? "Cartera consolidada de la entidad. La serie de volumen cambia de GLP a AUM en marzo de 2026."
        : "Banco individual con sucursales en el extranjero. Cierres a 31 de marzo.";
      headline = book;
      sub = balance
        ? "Volumen de crédito declarado por la entidad"
        : "Calidad de los activos declarada por la entidad";
      fields += options(
        "to",
        "Histórico hasta",
        available
          .slice()
          .reverse()
          .map((d) => [d, fullDate(d)]),
        at,
      );
    } else {
      const country = ind ? "India" : "Spain",
        modes = ind
          ? [
              ["risk", "GNPA sectorial"],
              ["volume", "Crédito pendiente"],
            ]
          : [
              ["risk", "Ratio de crédito dudoso"],
              ["volume", "Crédito pendiente"],
              ["doubtful", "Saldo dudoso"],
            ];
      const selected = tally(
        "pm",
        modes.map((m) => m[0]),
        "risk",
      );
      balance = selected !== "risk";
      let ix = selected === "risk" ? 6 : selected === "volume" ? 4 : 5;
      const list = D.sectors.filter((r) => r[0] === country && r[ix] != null),
        sectors = sorted(unique(list.map((r) => r[1]))),
        sector = tally(
          "sector",
          sectors,
          ind ? "Agriculture" : "All productive activities",
        );
      fields +=
        options("pm", "Variable", modes, selected) +
        options(
          "sector",
          "Actividad",
          sectors.map((k) => [k, shown(k)]),
          sector,
        );
      const related = list
          .filter((r) => r[1] === sector)
          .sort((a, b) => a[2].localeCompare(b[2])),
        available = related.map((r) => r[2]);
      at = tally("to", available, available.at(-1));
      scopeRows = related.filter((r) => r[2] <= at);
      dates = scopeRows.map((r) => r[2]);
      series = [
        {
          name: modes.find((m) => m[0] === selected)[1],
          v: scopeRows.map((r) => r[ix]),
          breaks: ind && !balance ? [dates.indexOf("2023-09-30")] : [],
        },
      ];
      unit = balance ? (ind ? "₹ crore" : "Millones de €") : "Porcentaje";
      sourceId = scopeRows.at(-1)[7];
      headline =
        country === "India"
          ? "India · " + shown(sector)
          : "España · " + shown(sector);
      sub = "Cartera nacional por actividad";
      perimeter = ind
        ? balance
          ? "El RBI publica estos saldos para una muestra de bancos declarantes distinta de la usada en las ratios GNPA."
          : "Desde septiembre de 2023 la serie GNPA incorpora small finance banks. El gráfico corta la línea en esa fecha."
        : "Banco de España, cuadro 4.18. Comercio y reparaciones está incluido en servicios.";
      fields += options(
        "to",
        "Histórico hasta",
        available
          .slice()
          .reverse()
          .map((d) => [d, fullDate(d)]),
        at,
      );
    }
    const format = balance ? (v) => nf(v, 0) + " " + unit : per;
    const last = series[0].v.at(-1),
      prev = series[0].v.at(-2),
      diff = prev == null ? null : last - prev;
    const details = listData(
      ["Fecha", ...series.map((z) => z.name)],
      dates.map((d, i) => [
        d,
        ...series.map((z) => (z.v[i] == null ? "Sin dato" : format(z.v[i]))),
      ]),
    );
    const graph = timed(headline, sub, unit, dates, series, format);
    return [
      fields,
      rowSet([
        kpi(series[0].name, format(last), fullDate(at)),
        kpi(
          "Variación",
          diff == null
            ? "—"
            : balance
              ? format(diff)
              : nf(100 * diff, 0) + " pb",
          "Desde el cierre anterior",
        ),
        kpi("Histórico", String(dates.length), "Fechas publicadas"),
      ]) +
        graph +
        `<p class="evidence">${esc(perimeter)} ${source(sourceId, "Fuente del cierre")}</p>` +
        details,
    ];
  }
  function stress() {
    const opt = D.books.map((b) => [
      b.key,
      b.key === "india"
        ? "India · cartera corporativa"
        : b.key === "spain"
          ? "España · líneas a pymes"
          : "Caso de entrevista · 10 M€",
    ]);
    const id = tally(
        "book",
        opt.map((r) => r[0]),
        "reference",
      ),
      book = D.books.find((b) => b.key === id);
    const presets = {
        Base: [0, 0, 0],
        Adverso: [1.5, 10, 15],
        Severo: [3.5, 20, 30],
      },
      chosen = tally(
        "preset",
        [...Object.keys(presets), "Personalizado"],
        "Adverso",
      );
    let shocks = presets[chosen] || [
      num("p", 1.5, -100, 100),
      num("l", 10, -100, 100),
      num("c", 15, -100, 100),
    ];
    let rows = book.rows.map((r, i) => ({
      sector: r.sector,
      ...Object.fromEntries(
        ["drawn", "undrawn", "pd", "lgd", "ccf"].map((k) => [
          k,
          num(
            "r" + i + k,
            r[k],
            0,
            k === "drawn" || k === "undrawn" ? 1e9 : 100,
          ),
        ]),
      ),
    }));
    const scope = tally("scope", ["All", ...rows.map((r) => r.sector)], "All"),
      budget = num("budget", book.budget, 0, 1e9);
    const [p, l, c] = shocks;
    stressLive = { id, p, l, c, rows };
    const result = A.scenario(rows, p, l, c, scope, budget),
      amt = (v) => money(v, book.currency);
    let fields =
      options("book", "Cartera ilustrativa", opt, id) +
      options(
        "preset",
        "Escenario",
        [...Object.keys(presets), "Personalizado"],
        chosen,
      ) +
      options(
        "scope",
        "Sector afectado",
        [["All", "Todos"], ...rows.map((r) => [r.sector, shown(r.sector)])],
        scope,
      ) +
      input("p", "Cambio de PD · pp", p, -100, 100, 0.1) +
      input("l", "Cambio de LGD · pp", l, -100, 100, 0.1) +
      input("c", "Cambio de CCF · pp", c, -100, 100, 0.1) +
      input(
        "budget",
        "Presupuesto · " +
          (book.currency === "EUR million" ? "millones de €" : "₹ crore"),
        budget,
        0,
        1e9,
        0.001,
      );
    const shift = (v, offset) => [
      ...new Set(offset.map((d) => +A.cap(v + d, -100, 100).toFixed(2))),
    ];
    const cols = shift(p, [-2, -1, 0, 1, 2]),
      levels = shift(l, [-10, -5, 0, 5, 10]);
    const cells = levels.flatMap((g) =>
      cols.map((q) => ({
        p: q,
        l: g,
        loss: A.scenario(rows, q, g, c, scope, budget).loss,
      })),
    );
    const min = Math.min(...cells.map((r) => r.loss)),
      max = Math.max(...cells.map((r) => r.loss));
    let t = book.currency === "EUR million";
    const short = (v) =>
      t ? (v >= 1 ? nf(v, 2) + " M€" : nf(v * 1000, 1) + " k€") : nf(v, 2);
    const heat = `<section><h3>Sensibilidad de la pérdida esperada</h3><p>Columnas · cambio de PD. Filas · cambio de LGD. Unidades en puntos porcentuales.</p><div class="heat-wrap"><table class="risk-heat"><thead><tr><th scope="col">LGD ↓ / PD →</th>${cols.map((k) => `<th>${nf(k, 1)}</th>`).join("")}</tr></thead><tbody>${levels
      .map(
        (g) =>
          `<tr><th scope="row">${nf(g, 1)}</th>${cells
            .filter((r) => r.l === g)
            .map((r) => {
              const shade = Math.round(
                  244 - (190 * (r.loss - min)) / (max - min || 1),
                ),
                pressed = r.p === p && r.l === l;
              return `<td><button type="button" data-hp="${r.p}" data-hl="${r.l}" aria-pressed="${pressed}" style="background:rgb(${shade},${shade},${shade});color:${shade >= 118 ? "black" : "white"}" aria-label="${esc("PD " + r.p + " y LGD " + r.l + " puntos, pérdida " + amt(r.loss))}">${short(r.loss)}</button></td>`;
            })
            .join("")}</tr>`,
      )
      .join(
        "",
      )}</tbody></table></div><p class="small">El tono oscuro indica mayor pérdida. Selecciona una celda para aplicar ambos cambios. ${book.currency === "EUR million" ? "k€ = miles de euros." : "Importes en ₹ crore."}</p></section>`;
    const editRows = rows
      .map(
        (r, i) =>
          `<tr><th>${esc(shown(r.sector))}</th>${["drawn", "undrawn", "ccf", "pd", "lgd"].map((k) => `<td><input class="form-control cell-num" type="number" min="0" max="${k === "drawn" || k === "undrawn" ? 1e9 : 100}" step="any" required aria-label="${esc(r.sector + " " + k)}" data-k="r${i}${k}" value="${r[k]}"></td>`).join("")}</tr>`,
      )
      .join("");
    const ed = `<details><summary>Editar supuestos por sector</summary><div class="table-responsive"><table class="table table-sm"><thead><tr>${["Sector", "Dispuesto", "Disponible", "CCF %", "PD %", "LGD %"].map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${editRows}</tbody></table></div></details>`;
    const contrib = listData(
      ["Sector", "EAD", "PD", "LGD", "Pérdida esperada"],
      result.book.map((r) => [
        shown(r.sector),
        amt(r.ead),
        per(r.pd),
        per(r.lgd),
        amt(r.loss),
      ]),
    );
    return [
      fields,
      rowSet([
        kpi("Pérdida esperada", amt(result.loss), "Base " + amt(result.base)),
        kpi(
          "Exposición al impago",
          amt(result.ead),
          "Tras conversión de las líneas",
        ),
        kpi(
          "PD que agota el presupuesto",
          per(result.reverse),
          result.reverse == null
            ? "Fuera del rango alcanzable"
            : "Con la LGD seleccionada",
        ),
      ]) +
        heat +
        ed +
        contrib +
        '<p class="evidence">Carteras simuladas a un año. PD, LGD y CCF son parámetros editables. Cada pérdida sectorial equivale a EAD × PD × LGD.</p>',
    ];
  }
  function whiskers(title, caption, rows, unit, key, active) {
    const valid = rows.filter((r) => r.mid != null),
      lo = Math.min(0, ...valid.map((r) => r.lo)),
      hi = Math.max(...valid.map((r) => r.hi), 0.1),
      span = (hi - lo) * 1.06 || 1;
    const x = (v) => (100 * (v - lo)) / span;
    return `<section class="risk-whiskers"><h3>${esc(title)}</h3><p>${esc(caption)}</p>${rows
      .map((r) => {
        const tag = key ? "button" : "div",
          attr = key
            ? `type="button" data-kpick="${esc(key)}" data-id="${esc(r.id)}" aria-pressed="${String(r.id) === String(active)}"`
            : "";
        return `<${tag} ${attr} class="risk-ir"><span>${esc(r.label)}</span><span class="rail"><i class="zero" style="left:${x(0)}%"></i>${r.mid == null ? "" : `<i class="segment" style="left:${x(r.lo)}%;width:${x(r.hi) - x(r.lo)}%"></i><i class="dot" style="left:${x(r.mid)}%"></i>`}</span><span><b>${nf(r.mid)} ${unit}</b><small>${r.mid == null ? "Sin dato" : nf(r.lo) + " – " + nf(r.hi)}</small></span></${tag}>`;
      })
      .join(
        "",
      )}<p class="small">Punto · estimación. Segmento · intervalo aproximado del 95 %.</p></section>`;
  }
  function models() {
    const kind = tally("evidence", ["india", "taiwan", "cr9"], "india");
    let fields = options(
      "evidence",
      "Evidencia",
      [
        ["india", "India · previsión de mora"],
        ["taiwan", "Taiwán · modelos de tarjetas"],
        ["cr9", "Grupo Santander · Pilar 3"],
      ],
      kind,
    );
    if (kind === "india") {
      const rr = A.ridge(
        D.companies
          .filter(
            (r) =>
              r[0] === "CreditAccess Grameen" && r[2] === "Gross NPA ratio",
          )
          .sort((a, b) => a[1].localeCompare(b[1])),
      );
      const names = {
        ridge: "Regresión ridge",
        last: "Último valor",
        mean: "Media móvil de cuatro trimestres",
      };
      const m = tally("method", Object.keys(names), "ridge"),
        last = tally(
          "modelEnd",
          rr.map((r) => r.period),
          rr.at(-1).period,
        ),
        rows = rr.filter((r) => r.period <= last);
      fields +=
        options("method", "Método", Object.entries(names), m) +
        options(
          "modelEnd",
          "Último trimestre",
          rr
            .slice()
            .reverse()
            .map((r) => [r.period, fullDate(r.period)]),
          last,
        );
      const err = (k) =>
        (100 * sum(rows, (r) => Math.abs(r.actual - r[k]))) / rows.length;
      const gr = timed(
        "Mora prevista y observada",
        "CreditAccess Grameen · previsión a un trimestre",
        "GNPA (%)",
        rows.map((r) => r.period),
        [
          { name: "Publicada", v: rows.map((r) => r.actual) },
          { name: names[m], v: rows.map((r) => r[m]) },
        ],
      );
      return [
        fields,
        rowSet([
          kpi("Error absoluto medio", nf(err(m)) + " pb", names[m]),
          kpi(
            "Método de referencia",
            nf(err("last")) + " pb",
            "Mismas fechas de prueba",
          ),
          kpi(
            "Trimestres evaluados",
            String(rows.length),
            "Ocho cierres de arranque",
          ),
        ]) +
          gr +
          listData(
            ["Cierre", "Real", "Ridge", "Último dato", "Media de 4T"],
            rows.map((r) => [
              r.period,
              per(r.actual),
              per(r.ridge),
              per(r.last),
              per(r.mean),
            ]),
          ),
      ];
    }
    if (kind === "cr9") {
      const ports = sorted(unique(D.bands.map((r) => r[0]))),
        port = tally("pdClass", ports, ports[0]),
        rows = D.bands.filter((r) => r[0] === port).sort((a, b) => a[2] - b[2]);
      fields += options("pdClass", "Cartera consolidada", ports, port);
      const gr = chart({
        title: "PD media e impago observado",
        caption: "Grupo Santander · EU CR9 · cierre de 2025",
        unit: "Porcentaje",
        x: rows.map((r, i) => i),
        labels: rows.map((r) => r[1]),
        tick: (i) => rows[i][1].split("–")[0] + "%",
        xTitle: "Límite inferior del tramo de PD",
        series: [
          { name: "PD media", v: rows.map((r) => r[5]) },
          { name: "Impago observado", v: rows.map((r) => r[6]) },
        ],
        format: per,
      });
      return [
        fields,
        gr +
          `<p class="evidence">Grupo prudencial global. La tasa observada corresponde a un año. ${source("SAN_CR9", "Pilar 3")}</p>` +
          listData(
            [
              "Banda de PD",
              "Deudores",
              "Impagos",
              "PD media",
              "Impago observado",
            ],
            rows.map((r) => [r[1], r[3], r[4], per(r[5]), per(r[6])]),
          ),
      ];
    }
    const model = tally("ml", ["boosting", "logistic"], "boosting"),
      split = tally("split", ["test", "validation"], "test"),
      dim = tally("gd", ["sex", "age"], "sex"),
      err = tally("er", ["miss", "false"], "miss");
    const mi = model === "boosting" ? 1 : 0,
      si = split === "test" ? 1 : 0,
      di = dim === "sex" ? 1 : 2;
    const capacity = split === "test" ? 100 : num("capacity", 100, 0, 1000),
      cost = split === "test" ? 5 : num("cost", 5, 0, 100),
      falseCost = split === "test" ? 1 : num("alarm", 1, 0, 100);
    const all = D.bins.filter((r) => r[0] === mi),
      opt = A.choose(
        all.filter((r) => r[1] === 0 && r[2] === 0),
        capacity,
        cost,
        falseCost,
      );
    const rule =
      split === "test"
        ? "optimal"
        : tally("rule", ["optimal", "manual"], "optimal");
    const t = rule === "manual" ? Math.round(num("cut", opt, 0, 100)) : opt;
    fields +=
      options(
        "ml",
        "Modelo",
        [
          ["boosting", "Árboles potenciados"],
          ["logistic", "Regresión logística"],
        ],
        model,
      ) +
      options(
        "split",
        "Partición",
        [
          ["test", "Prueba bloqueada"],
          ["validation", "Validación editable"],
        ],
        split,
      ) +
      options(
        "gd",
        "Auditar por",
        [
          ["sex", "Sexo registrado"],
          ["age", "Grupo de edad"],
        ],
        dim,
      ) +
      options(
        "er",
        "Error por grupo",
        [
          ["miss", "Impagos omitidos"],
          ["false", "Falsos positivos"],
        ],
        err,
      );
    if (split === "validation")
      fields +=
        options(
          "rule",
          "Política",
          [
            ["optimal", "Optimizar umbral"],
            ["manual", "Umbral manual"],
          ],
          rule,
        ) +
        (rule === "manual"
          ? input("cut", "Umbral (%)", t, 0, 100, 1)
          : input("capacity", "Capacidad por 1.000", capacity, 0, 1000, 1) +
            input("cost", "Coste por omisión", cost, 0, 100, 1) +
            input("alarm", "Coste por falsa alerta", falseCost, 0, 100, 1));
    const sample = all.filter((r) => r[1] === si),
      overall = sample.filter((r) => r[2] === 0),
      cm = A.conf(overall, t),
      cohorts = sorted(
        unique(sample.filter((r) => r[2] === di).map((r) => r[3])),
      );
    const groups = cohorts.map((k) => {
      const z = A.conf(
          sample.filter((r) => r[2] === di && r[3] === k),
          t,
        ),
        n = err === "miss" ? z.events : z.n - z.events,
        count = err === "miss" ? z.events - z.tp : z.flags - z.tp;
      return {
        id: k,
        label: { female: "Mujeres", male: "Hombres" }[k] || k,
        ...A.interval(count, n),
        n,
        count,
      };
    });
    const b = Array.from({ length: 10 }, (_, i) => ({
      i,
      n: 0,
      events: 0,
      p: 0,
    }));
    for (const r of overall) {
      const g = b[Math.floor(r[4] / 10)];
      g.n += r[5];
      g.events += r[6];
      g.p += r[7];
    }
    const filled = b.filter((v) => v.n);
    const gr = chart({
      title: "Calibración de las probabilidades",
      caption: "Taiwán, 2005 · impago de la cuota del mes siguiente",
      unit: "Porcentaje",
      x: filled.map((g) => g.i * 10 + 5),
      labels: filled.map((g) => g.i * 10 + "–" + (g.i + 1) * 10 + " %"),
      tick: (i) => filled[i].i * 10 + "%",
      xTitle: "Intervalo de probabilidad predicha",
      format: per,
      series: [
        { name: "Predicción media", v: filled.map((g) => (100 * g.p) / g.n) },
        {
          name: "Impago observado",
          v: filled.map((g) => (100 * g.events) / g.n),
        },
      ],
    });
    const out = whiskers(
      err === "miss"
        ? "Impagos omitidos por grupo"
        : "Falsos positivos por grupo",
      "Intervalos de Wilson. El denominador es el grupo con impago o sin impago, según la tasa seleccionada.",
      groups,
      "%",
      null,
      null,
    );
    return [
      fields,
      rowSet([
        kpi(
          "Revisiones por 1.000",
          nf((1000 * cm.flags) / cm.n, 1),
          "Umbral " + t + " %",
        ),
        kpi(
          "Falsas alertas por 1.000",
          nf((1000 * (cm.flags - cm.tp)) / cm.n, 1),
          nf(cm.n, 0) + " cuentas",
        ),
        kpi(
          "Impagos detectados",
          per((100 * cm.tp) / cm.events),
          cm.tp + " de " + cm.events,
        ),
      ]) +
        gr +
        out +
        listData(
          [
            "Grupo",
            "Casos del denominador",
            "Errores",
            "Tasa",
            "IC inferior",
            "IC superior",
          ],
          groups.map((r) => [
            r.label,
            r.n,
            r.count,
            per(r.mid),
            per(r.lo),
            per(r.hi),
          ]),
        ) +
        `<p class="evidence">Umbral de prueba fijado en validación, con 100 revisiones por mil y costes relativos 5 a 1. La muestra es taiwanesa. ${source("UCI", "UCI")}</p>`,
    ];
  }
  function inclusion() {
    const which = tally("study", ["findex", "trial"], "findex");
    let f = options(
      "study",
      "Fuente",
      [
        ["findex", "Global Findex"],
        ["trial", "Experimento de Kolkata"],
      ],
      which,
    );
    if (which === "trial") {
      const adjusted =
          tally("reg", ["strata", "adjusted"], "strata") === "adjusted",
        w = tally("week", ["8", "24", "52"], "24"),
        rows = D.trial.map((r) => {
          const mid = adjusted ? r[4] : r[2],
            se = adjusted ? r[5] : r[3];
          return {
            id: String(r[0]),
            label: r[0] + " semanas",
            mid,
            lo: mid - 1.96 * se,
            hi: mid + 1.96 * se,
            control: r[1],
            se,
          };
        }),
        selected = rows.find((r) => r.id === w);
      f +=
        options(
          "reg",
          "Especificación",
          [
            ["strata", "Estratos de aleatorización"],
            ["adjusted", "Estratos y covariables"],
          ],
          adjusted ? "adjusted" : "strata",
        ) +
        options(
          "week",
          "Semanas desde vencimiento final",
          ["8", "24", "52"],
          w,
        );
      return [
        f,
        rowSet([
          kpi(
            "Cambio en impago",
            "+" + nf(selected.mid) + " pp",
            w + " semanas tras el vencimiento final",
          ),
          kpi("Tasa de control", per(selected.control), "Contrato semanal"),
          kpi("Muestra", "845 mujeres", "169 grupos aleatorizados"),
        ]) +
          whiskers(
            "Efecto del período de gracia",
            "Cambio de dos semanas a dos meses antes de empezar a pagar. Selecciona un horizonte.",
            rows,
            "pp",
            "week",
            w,
          ) +
          listData(
            [
              "Horizonte",
              "Efecto (pp)",
              "Error agrupado",
              "IC inferior",
              "IC superior",
            ],
            rows.map((r) => [r.id, nf(r.mid), nf(r.se), nf(r.lo), nf(r.hi)]),
          ) +
          `<p class="evidence">Estimaciones de intención de tratar de la tabla 3. Intervalos recalculados a partir de los errores estándar publicados. ${source("KOLKATA", "Estudio original")}</p>`,
      ];
    }
    const indicator = tally("ind", ["account", "borrowed_formally"], "account"),
      sub = D.inclusion.filter((r) => r[2] === indicator),
      dims = unique(sub.map((r) => r[3])),
      dim = tally("dim", dims, "total");
    const base = sub.filter((r) => r[3] === dim),
      groups = unique(base.map((r) => r[4])),
      g = tally("who", groups, groups.includes("women") ? "women" : groups[0]);
    const waves = sorted(unique(base.map((r) => String(r[1])))),
      end = tally("wave", waves, waves.at(-1)),
      times = waves.filter((w) => w <= end);
    f +=
      options("ind", "Indicador", ["account", "borrowed_formally"], indicator) +
      options("dim", "Desglose", dims, dim) +
      options("who", "Población", groups, g) +
      options("wave", "Última ola", waves.slice().reverse(), end);
    const points = (c, y) =>
        base.find((r) => r[0] === c && String(r[1]) === y && r[4] === g)?.[5] ??
        null,
      col = ["India", "Spain"].map((c) => ({
        name: countries[c],
        v: times.map((y) => points(c, y)),
      }));
    const gr = chart({
      title: shown(indicator) + " en India y España",
      caption: shown(g) + " · estimaciones ponderadas del Banco Mundial",
      unit: "Porcentaje",
      x: times.map(Number),
      labels: times,
      xTitle: "Año de la encuesta",
      series: col,
      format: per,
    });
    return [
      f,
      gr +
        listData(
          ["Ola", "India (%)", "España (%)"],
          times.map((y) => [
            y,
            ...["India", "Spain"].map((c) =>
              points(c, y) == null ? "Sin dato" : per(points(c, y)),
            ),
          ]),
        ) +
        `<p class="evidence">Cada punto utiliza el denominador del grupo seleccionado. España carece de dato comparable de crédito formal en 2024. ${source("FINDEX", "Banco Mundial")}</p>`,
    ];
  }
  function render() {
    const tab = tally("tab", Object.keys(tabs), "cartera");
    liveChart = null;
    exportRows = null;
    Plot.clear();
    let [controls, body] = {
      cartera: portfolio,
      estres: stress,
      modelos: models,
      inclusion,
    }[tab]();
    root.innerHTML = `<div class="risk-top"><span>Riesgo de crédito · India y España</span><span>01.12.2026</span></div><nav aria-label="Consolas de análisis">${Object.entries(
      tabs,
    )
      .map(
        ([k, n]) =>
          `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${n}</button>`,
      )
      .join(
        "",
      )}</nav><div class="risk-controls">${controls}</div><div class="risk-content">${body}</div><div class="risk-actions"><button class="btn" type="button" data-csv>Exportar datos filtrados</button><a class="btn" href="source.zip" download>Descargar código y datos</a></div>`;
    if (liveChart) Plot.wire(dom(".risk-figure"), liveChart);
    exportName = "riesgo-" + tab;
  }
  function edited(node) {
    let k = node.dataset.k;
    if (!k) return;
    if (
      node.type === "number" &&
      (!node.value.trim() || !node.validity.valid)
    ) {
      node.reportValidity();
      return;
    }
    if (
      node.type === "number" &&
      Number(node.value) === Number(node.defaultValue)
    )
      return;
    const v = node.value;
    if (k === "book") change({ tab: "estres", book: v }, true);
    else if (["p", "l", "c"].includes(k)) {
      let { p, l, c } = stressLive;
      change({
        p: String(p),
        l: String(l),
        c: String(c),
        preset: "Personalizado",
        [k]: v,
      });
    } else if (k === "preset" && v === "Personalizado" && stressLive) {
      const { p, l, c } = stressLive;
      change({ preset: v, p: String(p), l: String(l), c: String(c) });
    } else if (k === "issuer")
      change({ issuer: v, to: null, pm: null, sector: null });
    else if (k === "pm" || k === "sector") change({ [k]: v, to: null });
    else if (k === "dim") change({ dim: v, who: null });
    else change({ [k]: v });
  }
  let rendering = false;
  const updateSource = render;
  render = function () {
    if (rendering) return;
    rendering = true;
    try {
      return updateSource();
    } finally {
      rendering = false;
    }
  };
  root.addEventListener("change", (e) => {
    if (!rendering && e.target.dataset.k) edited(e.target);
  });
  root.addEventListener("focusout", (e) => {
    if (!rendering && e.target.type === "number" && e.target.dataset.k)
      edited(e.target);
  });
  root.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.type === "number" && e.target.dataset.k) {
      e.preventDefault();
      edited(e.target);
    }
  });
  root.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.tab) change({ tab: b.dataset.tab });
    else if (b.dataset.hp !== undefined) {
      change({
        preset: "Personalizado",
        p: b.dataset.hp,
        l: b.dataset.hl,
        c: String(stressLive.c),
      });
      dom('.risk-heat [aria-pressed="true"]')?.focus({ preventScroll: true });
    } else if (b.dataset.kpick) {
      change({ [b.dataset.kpick]: b.dataset.id });
      dom('.risk-ir[aria-pressed="true"]')?.focus({ preventScroll: true });
    } else if (b.hasAttribute("data-csv") && exportRows) {
      const text = exportRows
        .map((r) =>
          r
            .map((v) => '"' + String(v ?? "").replace(/"/g, '""') + '"')
            .join(","),
        )
        .join("\r\n");
      saveDownload(
        new Blob(["\uFEFF", text], { type: "text/csv;charset=utf-8" }),
        exportName + ".csv",
      );
    }
  });
  window.addEventListener("popstate", () => {
    state = clean(Object.fromEntries(new URLSearchParams(location.search)));
    render();
  });
  render();
}

function saveDownload(blob, name) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

studio(chartData(window.LAB), analytics(), plotController());
