(() => {
  "use strict";

  const get = id => document.getElementById(id);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const series = JSON.parse(get("series-data").textContent);
  const compact = new Intl.NumberFormat("en-US", {
    notation: "compact", minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
  const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  const plot = get("plot");
  const canvas = plot.querySelector("canvas");
  let active = series[0];
  let measure = "total";
  let selected = active.points.length - 1;
  let chartBounds = null;
  const label = () => measure === "total" ? "Monthly transactions" : "Transactions per day";

  function drawChart() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    const values = active.points.map(p => p[measure]);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = Math.max(max - min, max * 0.02, 1);
    const magnitude = 10 ** Math.floor(Math.log10(range / 3));
    const step = [1, 2, 2.5, 5, 10].map(n => n * magnitude).find(n => n >= range / 3);
    const lo = Math.max(0, Math.floor((min - range * 0.05) / step) * step);
    const hi = Math.ceil((max + range * 0.05) / step) * step;
    const right = Math.max(42, Math.min(width * 0.1, 65));
    const left = 14;
    const end = width - right;
    const bottom = height - 26;
    const top = 12;
    const x = i => values.length > 1 ? left + i * (end - left) / (values.length - 1) : (end + left) / 2;
    const y = v => bottom - (v - lo) / (hi - lo) * (bottom - top);
    chartBounds = { left, end, width };
    const axis = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 });
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.textBaseline = "middle";
    for (let tick = lo; tick <= hi + step / 100; tick += step) {
      const py = y(tick);
      ctx.strokeStyle = "#e6e9f1";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, py);
      ctx.lineTo(end, py);
      ctx.stroke();
      ctx.textAlign = "left";
      ctx.fillStyle = "#555e70";
      ctx.fillText(axis.format(tick), end + 8, py);
    }
    const fill = ctx.createLinearGradient(0, top, 0, bottom);
    fill.addColorStop(0, "rgba(71,85,224,.19)");
    fill.addColorStop(1, "rgba(71,85,224,.012)");
    ctx.beginPath();
    ctx.moveTo(x(0), bottom);
    values.forEach((v, i) => ctx.lineTo(x(i), y(v)));
    ctx.lineTo(x(values.length - 1), bottom);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.beginPath();
    values.forEach((v, i) => i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v)));
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = "#4356d9";
    ctx.lineWidth = 2.6;
    ctx.stroke();
    const showEvery = Math.max(1, Math.ceil(values.length / Math.max(2, Math.floor((end - left) / 43))));
    ctx.textAlign = "center";
    active.points.forEach((point, i) => {
      if (i !== values.length - 1 && (i % showEvery || (values.length - 1 - i < showEvery))) return;
      ctx.fillStyle = "#555e70";
      ctx.fillText(point.short, x(i), height - 8);
    });
    ctx.beginPath();
    ctx.arc(x(selected), y(values[selected]), 5.3, 0, 2 * Math.PI);
    ctx.fillStyle = "#4356d9";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  function refreshPoint() {
    const p = active.points[selected];
    get("chart-number").textContent = compact.format(p[measure]);
    get("chart-date").textContent = p.label;
    get("chart-number").title = whole.format(p[measure]);
    plot.setAttribute("aria-valuemax", String(active.points.length));
    plot.setAttribute("aria-valuenow", String(selected + 1));
    plot.setAttribute("aria-valuetext", [p.label, whole.format(p[measure]), label()].join(", "));
    drawChart();
  }

  function refreshChart() {
    get("chart-annotation").textContent = [active.name, label()].join(" · ");
    get("chart-scope").textContent = active.scope;
    const growth = get("quarter-growth");
    growth.replaceChildren();
    if (active.change !== null) {
      const mark = document.createElement("b");
      mark.className = active.change >= 0 ? "positive" : "negative";
      mark.textContent = (active.change >= 0 ? "+" : "") + active.change.toFixed(2) + "%";
      growth.append(mark, document.createTextNode(" daily average · " + active.context));
    } else {
      growth.textContent = active.context;
    }
    all("[data-month-table]").forEach(table => { table.hidden = table.dataset.monthTable !== active.id; });
    refreshPoint();
  }

  all('input[name="rail"]').forEach(radio => radio.addEventListener("change", () => {
    active = series.find(item => item.id === radio.value);
    refreshChart();
  }));
  all('input[name="measure"]').forEach(radio => radio.addEventListener("change", () => {
    measure = radio.value;
    refreshChart();
  }));

  function pointAt(event) {
    if (!chartBounds) return;
    const x = event.clientX - canvas.getBoundingClientRect().left;
    const fraction = (x - chartBounds.left) / (chartBounds.end - chartBounds.left);
    const index = Math.round(Math.max(0, Math.min(1, fraction)) * (active.points.length - 1));
    if (index !== selected) {
      selected = index;
      refreshPoint();
    }
  }
  plot.addEventListener("pointerdown", pointAt);
  plot.addEventListener("pointermove", event => {
    if (event.pointerType === "mouse" || event.buttons) pointAt(event);
  });
  plot.addEventListener("keydown", event => {
    const last = active.points.length - 1;
    const positions = { ArrowLeft: selected - 1, ArrowDown: selected - 1,
      ArrowRight: selected + 1, ArrowUp: selected + 1, Home: 0, End: last };
    if (!(event.key in positions)) return;
    event.preventDefault();
    selected = Math.max(0, Math.min(last, positions[event.key]));
    refreshPoint();
  });

  const entityRows = all("[data-entity]");
  const pageSize = 7;
  let page = 0;
  const normal = value => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const searchable = new Map(entityRows.map(row => [row, normal(row.textContent)]));

  function filterDirectory() {
    const text = normal(get("entity-search").value);
    const region = get("region").value;
    const theme = get("theme").value;
    const hits = entityRows.filter(row =>
      (!region || row.dataset.region === region) && (!theme || row.dataset.theme === theme) &&
      searchable.get(row).includes(text));
    const pages = Math.max(1, Math.ceil(hits.length / pageSize));
    page = Math.max(0, Math.min(page, pages - 1));
    const visible = new Set(hits.slice(page * pageSize, (page + 1) * pageSize));
    entityRows.forEach(row => {
      row.hidden = !visible.has(row);
      if (row.hidden) row.querySelector("details").open = false;
    });
    get("entity-count").textContent = hits.length + (hits.length === 1 ? " organisation" : " organisations");
    get("no-results").hidden = hits.length > 0;
    document.querySelector(".pager").hidden = hits.length <= pageSize;
    get("page-label").textContent = "Page " + (page + 1) + " of " + pages;
    get("previous").disabled = page === 0;
    get("next").disabled = page === pages - 1;
  }
  ["entity-search", "region", "theme"].forEach(id =>
    get(id).addEventListener(id === "entity-search" ? "input" : "change", () => {
      page = 0;
      filterDirectory();
    }));
  get("clear").addEventListener("click", () => {
    ["entity-search", "region", "theme"].forEach(id => { get(id).value = ""; });
    page = 0;
    filterDirectory();
    get("entity-search").focus();
  });
  get("previous").addEventListener("click", () => { page--; filterDirectory(); });
  get("next").addEventListener("click", () => { page++; filterDirectory(); });

  all("[data-case]").forEach(card => {
    const select = card.querySelector("select");
    const update = () => all("[data-outcome]", card).forEach(outcome => {
      outcome.hidden = outcome.dataset.outcome !== select.value;
    });
    select.addEventListener("change", update);
    update();
  });
  const sections = all("main > .view");
  function navigate() {
    const id = location.hash.slice(1);
    const section = sections.find(view => view.id === id) || sections[0];
    const old = sections.find(view => !view.hidden);
    sections.forEach(view => { view.hidden = view !== section; });
    all(".views a").forEach(a => {
      if (a.hash === "#" + section.id) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    if (old !== section) {
      window.scrollTo(0, 0);
      const heading = section.querySelector("h1");
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    if (section.id === "overview") drawChart();
  }
  document.documentElement.classList.add("enhanced");
  filterDirectory();
  refreshChart();
  navigate();
  window.addEventListener("hashchange", navigate);
  if ("ResizeObserver" in window) new ResizeObserver(drawChart).observe(plot);
  else window.addEventListener("resize", drawChart);
})();
