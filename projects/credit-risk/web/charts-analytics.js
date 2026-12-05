function analytics() {
  "use strict";
  const cap = (n, low, high) => Math.min(high, Math.max(low, n));
  function scenario(rows, p, l, c, scope, budget) {
    const book = rows.map((r) => {
      const hit = scope === "All" || r.sector === scope;
      const ead =
        r.drawn + (r.undrawn * cap(r.ccf + (hit ? c : 0), 0, 100)) / 100;
      const pd = cap(r.pd + (hit ? p : 0), 0, 100),
        lgd = cap(r.lgd + (hit ? l : 0), 0, 100);
      const loss = (ead * pd * lgd) / 10000;
      return {
        sector: r.sector,
        hit,
        ead,
        pd,
        lgd,
        loss,
        base: ((r.drawn + (r.undrawn * r.ccf) / 100) * r.pd * r.lgd) / 10000,
      };
    });
    const sum = (key) => book.reduce((a, r) => a + r[key], 0);
    const remaining =
        budget - book.reduce((a, r) => a + (r.hit ? 0 : r.loss), 0),
      severity = book.reduce(
        (a, r) => a + (r.hit ? (r.ead * r.lgd) / 100 : 0),
        0,
      );
    return {
      book,
      ead: sum("ead"),
      loss: sum("loss"),
      base: sum("base"),
      reverse:
        severity > 0 && remaining >= 0 && remaining <= severity
          ? (100 * remaining) / severity
          : null,
    };
  }
  function conf(rows, t) {
    return rows.reduce(
      (a, r) => {
        a.n += r[5];
        a.events += r[6];
        if (r[4] >= t) {
          a.tp += r[6];
          a.flags += r[5];
        }
        return a;
      },
      { n: 0, events: 0, flags: 0, tp: 0 },
    );
  }
  function choose(rows, capPerK, miss = 5, alarm = 1) {
    let best = [Infinity, Infinity, 0];
    for (let t = 0; t <= 100; t++) {
      const r = conf(rows, t);
      if (r.flags * 1000 > capPerK * r.n) continue;
      const cost = miss * (r.events - r.tp) + alarm * (r.flags - r.tp);
      if (cost < best[0] || (cost === best[0] && r.flags <= best[1]))
        best = [cost, r.flags, t];
    }
    return best[2];
  }
  function interval(k, n) {
    if (!n) return { mid: null, lo: null, hi: null };
    const p = k / n,
      z = 1.95996398454,
      den = 1 + (z * z) / n,
      ctr = (p + (z * z) / (2 * n)) / den,
      d = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den;
    return {
      mid: 100 * p,
      lo: 100 * Math.max(0, ctr - d),
      hi: 100 * Math.min(1, ctr + d),
    };
  }
  function ridge(gnpa) {
    const out = [];
    for (let end = 8; end < gnpa.length; end++) {
      const history = gnpa.slice(0, end).map((r) => r[3]),
        d = history.slice(1).map((v, i) => v - history[i]);
      const x = d.slice(0, -1),
        beta =
          x.reduce((v, n, i) => v + n * d[i + 1], 0) /
          (1 + x.reduce((v, n) => v + n * n, 0)),
        base = history.at(-1);
      out.push({
        period: gnpa[end][1],
        actual: gnpa[end][3],
        ridge: cap(base + beta * d.at(-1), 0, 100),
        last: base,
        mean: history.slice(-4).reduce((a, b) => a + b) / 4,
        beta,
      });
    }
    return out;
  }
  return { scenario, conf, choose, interval, ridge, cap };
}
