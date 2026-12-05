function plotController() {
  const svgNS = "http://www.w3.org/2000/svg";
  let prevObserver = null;
  function element(name, attrs, value) {
    const node = document.createElementNS(svgNS, name);
    Object.entries(attrs || {}).forEach(([k, v]) => node.setAttribute(k, v));
    if (value != null) node.textContent = value;
    return node;
  }
  function clear() {
    prevObserver?.disconnect();
    prevObserver = null;
  }
  function wire(host, spec) {
    clear();
    const svg = host.querySelector("svg"),
      tip = host.querySelector(".point-read"),
      cursor = host.querySelector("[data-observation]");
    const keys = spec.series.map((_, i) => i);
    let visible = new Set(keys),
      current = spec.x.length - 1;
    const f =
      spec.format ||
      ((v) =>
        Number(v).toLocaleString("es-ES", { maximumFractionDigits: 2 }) + " %");
    const label = (i) => spec.tick?.(i) || String(spec.labels[i]);
    function read() {
      if (!tip) return;
      tip.replaceChildren();
      const text = document.createElement("strong");
      text.textContent = String(spec.labels[current] ?? "");
      tip.append(text);
      spec.series.forEach((s, j) => {
        if (!visible.has(j)) return;
        const v = s.v[current];
        let span = document.createElement("span");
        span.textContent = s.name + "  " + (v == null ? "Sin dato" : f(v));
        tip.append(span);
      });
    }
    function draw() {
      const width = Math.max(245, Math.floor(host.clientWidth || 565)),
        height = width < 435 ? 229 : 258;
      const left = width < 400 ? 63 : 70,
        right = width - 18,
        top = 13,
        bottom = height - 46;
      svg.replaceChildren();
      svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
      svg.style.height = height + "px";
      svg.append(
        element("title", {}, spec.title),
        element(
          "desc",
          {},
          spec.unit +
            ". " +
            spec.labels.length +
            " observaciones. Usa el selector de observación para leer los valores.",
        ),
      );
      const all = spec.series.flatMap((s, j) =>
        visible.has(j) ? s.v.filter(Number.isFinite) : [],
      );
      if (!all.length) {
        svg.append(
          element(
            "text",
            { x: left, y: height / 2, class: "plot-text" },
            "Sin observaciones publicadas",
          ),
        );
        read();
        return;
      }
      const low = Math.min(...all, 0),
        high = Math.max(...all, 0),
        extent = high - low || 1;
      const rough = extent / 3.5,
        mag = 10 ** Math.floor(Math.log10(rough)),
        part = rough / mag;
      const step =
        (part <= 1
          ? 1
          : part <= 2
            ? 2
            : part <= 2.5
              ? 2.5
              : part <= 5
                ? 5
                : 10) * mag;
      const ymin = Math.floor(low / step) * step,
        ymax = Math.ceil((high || 1) / step) * step;
      const xx = (i) =>
        spec.x.length === 1
          ? (left + right) / 2
          : left +
            4 +
            ((right - left - 8) * (spec.x[i] - spec.x[0])) /
              (spec.x.at(-1) - spec.x[0] || 1);
      const yy = (y) =>
        bottom -
        2 -
        ((bottom - top - 5) * (y - ymin)) /
          Math.max(Number.EPSILON, ymax - ymin);
      const add = (name, attrs, t) => svg.append(element(name, attrs, t));
      add("rect", {
        x: left,
        y: top,
        width: right - left,
        height: bottom - top,
        fill: "none",
        class: "frame-line",
        "data-chart-frame": "",
      });
      for (let q = 0; q < 8; q++) {
        const v = ymin + q * step;
        if (v > ymax + step * 0.001) break;
        const y = yy(v);
        add("line", { x1: left, x2: right, y1: y, y2: y, class: "grid-line" });
        add(
          "text",
          { x: left - 6, y: y + 4, "text-anchor": "end", class: "plot-text" },
          spec.axis ? spec.axis(v) : String(Number(v.toFixed(2))),
        );
      }
      add(
        "text",
        {
          x: (right + left) / 2,
          y: height - 2,
          "text-anchor": "middle",
          class: "plot-text axis-title",
          "data-axis": "x",
        },
        spec.xTitle || "Fecha de observación",
      );
      add(
        "text",
        {
          x: 0,
          y: 0,
          transform: `translate(12 ${(bottom + top) / 2}) rotate(-90)`,
          "text-anchor": "middle",
          class: "plot-text axis-title",
          "data-axis": "y",
        },
        spec.unit,
      );
      const wanted = width < 440 ? 3 : 5,
        ticks = Array.from(
          new Set(
            Array.from({ length: Math.min(spec.x.length, wanted) }, (_, j) =>
              Math.round(
                (j * (spec.x.length - 1)) /
                  Math.max(1, Math.min(spec.x.length, wanted) - 1),
              ),
            ),
          ),
        );
      let prior = -Infinity;
      for (const i of ticks) {
        const side =
          i === 0 ? "start" : i === spec.x.length - 1 ? "end" : "middle";
        const text = element(
          "text",
          { x: xx(i), y: bottom + 16, "text-anchor": side, class: "plot-text" },
          label(i),
        );
        svg.append(text);
        let box;
        try {
          box = text.getBBox();
        } catch {}
        if (box?.width && box.x < prior + 4) {
          if (i !== spec.x.length - 1) {
            text.remove();
            continue;
          }
        }
        if (box) prior = box.x + box.width;
      }
      spec.series.forEach((s, j) => {
        if (!visible.has(j)) return;
        let path = "",
          active = false;
        const css = "series-" + (j % 3);
        s.v.forEach((v, i) => {
          if (v == null) {
            active = false;
            return;
          }
          const join = active && !(s.breaks || []).includes(i);
          path += (join ? " L" : " M") + xx(i) + " " + yy(v);
          active = true;
        });
        add("path", { d: path, class: "series-line " + css, fill: "none" });
        for (let i = 0; i < s.v.length; i++)
          if (s.v[i] != null && (s.v.length < 40 || i === current))
            add("circle", {
              cx: xx(i),
              cy: yy(s.v[i]),
              r: s.v.length < 20 ? 2.4 : 1.7,
              class: "point " + css,
            });
      });
      if (current >= 0) {
        const x = xx(current);
        add("line", {
          x1: x,
          x2: x,
          y1: top,
          y2: bottom,
          class: "cursor-line",
          "data-chart-hover-guide": "",
        });
        spec.series.forEach((s, j) => {
          const v = s.v[current];
          if (visible.has(j) && v != null)
            add("circle", {
              cx: x,
              cy: yy(v),
              r: 4.2,
              class: "cursor-point series-" + (j % 3),
              "data-chart-hover-marker": "",
            });
        });
      }
      const overlay = element("rect", {
        x: left,
        y: top,
        width: right - left,
        height: bottom - top,
        fill: "transparent",
        "data-chart-hit": "",
        "data-chart-hover-overlay": "cross-series",
      });
      svg.append(overlay);
      function nearest(e) {
        const px =
          ((e.clientX - svg.getBoundingClientRect().left) * width) /
          svg.getBoundingClientRect().width;
        let i = 0;
        for (let k = 1; k < spec.x.length; k++)
          if (Math.abs(xx(k) - px) < Math.abs(xx(i) - px)) i = k;
        if (i !== current) {
          current = i;
          if (cursor) cursor.value = String(i);
          draw();
        }
      }
      overlay.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "touch") nearest(e);
      });
      overlay.addEventListener("pointerdown", nearest);
      read();
    }
    host.querySelectorAll("[data-series]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.series);
        if (visible.has(idx)) {
          if (visible.size === 1) return;
          visible.delete(idx);
        } else visible.add(idx);
        btn.setAttribute("aria-pressed", String(visible.has(idx)));
        draw();
      }),
    );
    if (cursor)
      cursor.addEventListener("input", () => {
        current = Number(cursor.value);
        draw();
      });
    if (typeof ResizeObserver !== "undefined") {
      prevObserver = new ResizeObserver(draw);
      prevObserver.observe(host);
    }
    draw();
  }
  return { wire, clear };
}
