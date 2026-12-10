/* Part 1: game demand. D is the page's data, written into the page by tools/build_site.py.
   Words on the page are plain; the technical name of a thing sits in its hover. */
(() => {
  const {$, el, svg, fmt, signed, esc, heat, tend, TEND, zStep, rampHtml, table, swatch, plain, pager, tablePager, NONE} = Lab;
  const C = D.crowds, src = t => `<span class="src">${t}</span>`;
  const day = iso => { const d = new Date(iso.slice(0, 10) + "T12:00:00Z");
    return d.getUTCDate() + " " + d.toLocaleString("en-US", {month: "long", timeZone: "UTC"}); };
  const FULL = D.miami[0].full, seats = pct => Math.round(pct * FULL / 100 / 5) * 5;   // one percent of a full house, in seats
  const hover = (node, show, c) => {
    node.addEventListener("pointerenter", show); node.addEventListener("focus", show);
    node.addEventListener("pointerleave", () => c.tip(null)); node.addEventListener("blur", () => c.tip(null));
  };
  const ICON = {
    pass: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="#0D1218" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    fail: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="#0D1218" stroke-width="3.4" stroke-linecap="round"/></svg>',
  };

  /* ---------- 1. every Miami home crowd ---------- */
  const lastSeason = C.seasons[C.seasons.length - 1].s;
  const soft = [];                                    // runs of seasons under 90 percent full, read from the rows
  C.seasons.filter(r => r.share < 90).forEach(r => {
    const g = soft[soft.length - 1];
    if (g && r.s === g[1] + 1) g[1] = r.s; else soft.push([r.s, r.s]);
  });
  const softWords = soft.map(([a, b]) => a === b ? (a === lastSeason ? `${a} so far` : `${a}`) : `${a} to ${b}`);
  const softList = softWords.length > 1 ? softWords.slice(0, -1).join(", ") + " and " + softWords[softWords.length - 1] : softWords[0] || "none";
  const fullSeasons = C.seasons.filter(r => r.share >= 97).length;
  const kLo = Math.min(...C.games.map(g => g.k)), kHi = Math.max(...C.games.map(g => g.k));

  function crowds(stage, c) {
    const {W, H, add} = svg(stage), narrow = c.narrow, L = narrow ? 70 : 86, R = narrow ? 8 : 22, T = 46, B = 44;
    const first = C.seasons[0].s, span = lastSeason - first + 1;
    const colW = (W - L - R) / span, x = v => L + (v - first + .5) * colW;
    const lo = 48000, hi = 76000, y = a => T + (hi - a) / (hi - lo) * (H - T - B);
    soft.forEach(([a, b]) => {
      const word = b === lastSeason ? "NOW" : (b > a || !narrow) ? "SOFT" : "", edge = b === lastSeason && narrow;
      add("rect", {x: x(a) - colW / 2 + 2, y: T - 30, width: colW * (b - a + 1) - 4, height: H - T - B + 30, rx: 9, fill: "url(#soft)"});
      if (word) add("text", {x: edge ? W - R - 2 : (x(a) + x(b)) / 2, y: T - 10, "text-anchor": edge ? "end" : "middle", class: "note"}, word);
    });
    add("rect", {x: x(C.limits) - colW / 2 + 3, y: T, width: colW - 6, height: H - T - B, rx: 7, fill: "rgba(255,255,255,.05)"});
    for (let a = 50000; a <= 75000; a += 5000) {
      add("line", {x1: L, x2: W - R, y1: y(a), y2: y(a), stroke: "rgba(125,211,252,.13)"});
      add("text", {x: L - 10, y: y(a) + 6, "text-anchor": "end"}, fmt(a));
    }
    add("text", {x: 14, y: 22, class: "axw"}, narrow ? "CROWD" : "CROWD, BIGGER IS UP");
    C.seasons.map(r => r.s).concat([C.limits]).forEach(v => {
      if (narrow && (v - first) % 4) return;
      add("text", {x: x(v), y: H - 16, "text-anchor": "middle", fill: v === C.limits ? "#8C98AB" : null},
        narrow || colW < 46 ? "'" + String(v).slice(2) : v);
    });
    C.full.forEach((f, i) => {
      const x1 = x(f.from) - colW / 2, x2 = x(f.to) + colW / 2;
      add("line", {x1, x2, y1: y(f.n), y2: y(f.n), stroke: "#67E8F9", "stroke-width": 2.5, "stroke-dasharray": "9 7", opacity: .85});
      add("text", {x: i ? x2 - 6 : x(2005), y: y(f.n) - 10, "text-anchor": i ? "end" : "middle", class: "fullw"},
        (narrow ? "FULL, " : i ? "FULL AFTER THE REBUILD, " : "STADIUM FULL, ") + fmt(f.n));
    });
    const per = {};
    C.games.forEach((g, i) => {
      per[g.s] = (per[g.s] || 0) + 1;
      const cx = x(g.s) + ((per[g.s] - 1) % 3 - 1) * Math.min(9, colW * .2), cy = y(Math.max(lo + 400, g.a));
      const d = add("g", {class: "dot", tabindex: 0, role: "img",
        "aria-label": `${g.d}, against the ${g.opp}: ${fmt(g.a)}, ${g.share} percent of full`});
      d.appendChild(el("circle", {cx, cy, r: 13, fill: "transparent"}));
      d.appendChild(el("circle", {cx, cy, r: narrow ? 5.5 : 6.5, fill: heat(g.k), class: "m", stroke: "rgba(10,14,20,.9)",
        "stroke-width": 1.5, filter: "url(#glow)", style: `animation-delay:${i * 5}ms`}));
      hover(d, () => c.tip(`<div class="l">${g.d}, week ${g.w}</div><div class="l">against the ${g.opp}</div>
        <div class="big">${fmt(g.a)}</div><div class="l">${swatch(g.share + " percent of full", g.k)}</div>
        <div class="l">Miami's usual: ${C.mean} percent, spread ${C.sd}, ${C.n} games. z ${signed(g.z)}</div>`, cx, cy), c);
    });
  }
  function crowdsTwin(c, elm) {
    const heads = [{t: "Date", c: "t"}, {t: "Visitor", c: "t"}, {t: "Crowd"}, {t: c.narrow ? "Full" : "Percent of full"}];
    const short = g => { const p = g.d.split(" "); return `${p[0]} ${p[1].slice(0, 3)} ${p[2].slice(2)}`; };   // 8 Sep 02 on a phone
    tablePager(elm, c, heads, C.games.map(g => [c.narrow ? short(g) : g.d, g.opp, fmt(g.a), swatch(g.share.toFixed(1), g.k)]), "Games");
  }

  /* ---------- 2. the scorecard ---------- */
  const TESTS = [{i: 0, when: "Known when the schedule comes out"}, {i: 1, when: "Known the week of the game"}];
  const passed = D.scorecard.slice(0, 2).filter(r => r.pass).length, week = D.scorecard[1];
  const count = n => ["No", "One", "Both"][n] || n;
  const guess = b => "The simple guess: " + b.charAt(0).toLowerCase() + b.slice(1);
  const pos = v => 50 + Math.max(-0.25, Math.min(0.25, v)) / 0.25 * 50;
  const gauge = r => `<div class="gauge" role="img" aria-label="Gain ${signed(r.gain)} percent of a house, give or take ${r.se.toFixed(2)}">
    <span class="gl c">Same as the simple guess</span><span class="axis"></span><span class="zero"></span>
    <span class="wh" style="left:${pos(r.gain - r.se)}%;width:${pos(r.gain + r.se) - pos(r.gain - r.se)}%"></span>
    <span class="pt" style="left:${pos(r.gain)}%"></span><span class="gl l">Worse</span><span class="gl r">Better</span></div>`;
  function scorecard(stage, c) {
    const short = !c.narrow && c.H < 420;
    if (short) {
      pager(stage, () => TESTS.length, (body, at) => { body.innerHTML = tiles([TESTS[at]], "wide"); },
        at => `<b>Test ${at + 1} of ${TESTS.length}</b>: ${D.scorecard[TESTS[at].i].model}`);
      return;
    }
    stage.innerHTML = tiles(TESTS, "");

    function tiles(list, kind) {
    const top = Math.max(...D.scorecard.slice(0, 2).flatMap(r => [r.mae_model, r.mae_base])) * 1.12;
    return `<div class="tiles ${kind}" style="--cols:${list.length}">` + list.map(t => {
      const r = D.scorecard[t.i];
      return `<article class="tile" style="--hue:var(--cyan)">
        <div><div class="when">${t.when}</div><h3>${r.model}</h3>${c.narrow ? `<div class="nline on">Guess: ${r.baseline.charAt(0).toLowerCase() + r.baseline.slice(1)}</div>` : ""}</div>
        <div class="bars">
          <div class="hrow"><span class="hl">${c.narrow ? "Model" : "The model"}</span><span class="track"><i style="width:${r.mae_model / top * 100}%"></i></span><span class="hv">${r.mae_model.toFixed(2)}</span></div>
          <div class="hrow base"><span class="hl">${c.narrow ? "Guess" : guess(r.baseline)}</span><span class="track"><i style="width:${r.mae_base / top * 100}%"></i></span><span class="hv">${r.mae_base.toFixed(2)}</span></div>
        </div>
        ${gauge(r)}
        <div class="verdict ${r.pass ? "pass" : "fail"}">${ICON[r.pass ? "pass" : "fail"]}${c.narrow ? (r.pass ? "Beat the guess" : "Did not beat it") : r.pass ? "Beat the simple guess" : "Did not beat the simple guess"}</div>
        <div class="nums" title="Gain over the baseline, with its standard error from resampling whole team seasons">Gain ${signed(r.gain)}, give or take ${r.se.toFixed(2)}</div>
        <div class="nline">${fmt(r.n)} games, ${r.clusters} team seasons, ${D.counts.holdout_seasons}. Never used to fit.</div>
      </article>`;
    }).join("") + `</div>`;
    }
  }
  function scorecardTwin(c) {
    const note = i => i === 2 ? "Extra, not one of the two written tests" : i > 2 ? "Soft teams only, looked at afterwards" : "Written test";
    const all = D.scorecard.concat(D.exploratory);
    if (c.narrow) return table([{t: "Model, against", c: "t"}, {t: "Gain"}, {t: "Result", c: "t"}],
      all.map((r, i) => [`${r.model}, ${r.baseline.charAt(0).toLowerCase() + r.baseline.slice(1)}. ${note(i)}`, signed(r.gain, 3), r.pass ? "Beat it" : "Did not"]));
    return table([{t: "Model", c: "t"}, {t: "The simple guess", c: "t"}, {t: "Kind", c: "t"}, {t: "Games"}, {t: "Model miss"},
      {t: "Guess miss"}, {t: "Gain"}, {t: "Give or take"}, {t: "Result", c: "t"}],
      all.map((r, i) => [r.model, r.baseline, note(i), fmt(r.n), r.mae_model.toFixed(2), r.mae_base.toFixed(2), signed(r.gain, 3),
        r.se.toFixed(3), r.pass ? "Beat it" : "Did not beat it"]));
  }

  /* ---------- 3. what the model leans on: one dot per test game ---------- */
  const KNOWN = k => ["spread_line", "total_line"].includes(k) ? "At kickoff (the closing line)"
    : ["kick_hour_et", "off_sunday"].includes(k) ? "At schedule release (the final slot)"
    : D.features.schedule.includes(k) ? "At schedule release" : "The week of the game";
  const SW = D.swarm || [], hidden = Object.fromEntries(D.drivers.map(r => [r.key, r]));
  const up = s => s.x.filter(v => v > 0.005).length, down = s => s.x.filter(v => v < -0.005).length;
  function inputs(stage, c) {
    const wide = !c.narrow && c.W >= 1180, n = Math.max(3, Math.min(SW.length, Math.floor((c.H - 44) / (c.narrow ? 58 : 50))));
    const rows = SW.slice(0, n), top = SW[0].moves;
    stage.innerHTML = `<div class="sw-wrap${wide ? " wide" : ""}">
      <div class="sw-main">
        <div class="sw-row sw-hd"><span></span><span>Moves the forecast</span><span class="sw-lr"><span>Lowers it</span><span>Raises it</span></span></div>
        ${rows.map((s, i) => `<div class="sw-row" tabindex="0" data-i="${i}">
          <span class="sw-name">${s.name}</span>
          <span class="sw-bar"><span class="track"><i style="width:${Math.max(2, s.moves / top * 100)}%;animation-delay:${i * 50}ms"></i></span><b>${s.moves.toFixed(2)}</b></span>
          <span class="sw-well" data-i="${i}"></span></div>`).join("")}
      </div>
      ${wide ? `<aside class="sw-side"><div class="sw-banner"><b>Inputs</b><span>ranked, ${fmt(D.swarm_n)} test games</span></div>
        <table class="sw-tab"><thead><tr><th scope="col">Rank</th><th scope="col" class="t">Input</th><th scope="col">Moves</th><th scope="col">Raises it in</th></tr></thead>
        <tbody>${rows.map((s, i) => `<tr><td class="rk">${i + 1}</td><td class="t">${s.name}</td><td>${s.moves.toFixed(2)}</td><td>${Math.round(up(s) / s.x.length * 100)}%</td></tr>`).join("")}</tbody></table></aside>` : ""}
    </div>`;
    // the dots: each test game where this input pushed its forecast, stacked in columns so none hides another
    const all = rows.flatMap(s => s.x).map(Math.abs).sort((a, b) => a - b), span = Math.max(0.5, all[Math.floor(all.length * .995)] || 1);
    stage.querySelectorAll(".sw-well").forEach(well => {
      const s = rows[+well.dataset.i], W = well.clientWidth, H = well.clientHeight, r = c.narrow ? 2.6 : 3.4, d = r * 2 + .6;
      const x = v => W / 2 + Math.max(-1, Math.min(1, v / span)) * (W / 2 - r - 4);
      const cols = {}, svgEl = el("svg", {class: "chart", viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true"});
      svgEl.appendChild(el("line", {x1: W / 2, x2: W / 2, y1: 3, y2: H - 3, stroke: "rgba(255,255,255,.85)", "stroke-width": 2}));
      const order = s.x.map((v, j) => j).sort((a, b) => Math.abs(s.x[a]) - Math.abs(s.x[b]));
      const maxRows = Math.max(1, Math.floor((H - 6) / d));
      order.forEach(j => {
        const cx = Math.round(x(s.x[j]) / d) * d, k = (cols[cx] = (cols[cx] || 0) + 1) - 1;
        const lane = k % maxRows, off = (lane % 2 ? 1 : -1) * Math.ceil(lane / 2) * d;
        svgEl.appendChild(el("circle", {cx: cx + (k >= maxRows ? (k % 3 - 1) * 1.2 : 0), cy: H / 2 + off, r,
          fill: s.k[j] == null ? "#3A4150" : tend(s.k[j]), stroke: "rgba(10,14,20,.75)", "stroke-width": .8}));
      });
      well.appendChild(svgEl);
    });
    stage.querySelectorAll(".sw-row[data-i]").forEach(node => { const s = rows[+node.dataset.i], h = hidden[s.key];
      hover(node, () => c.tipAt(node, `<div class="l">${s.name}</div><div class="big">${s.moves.toFixed(2)}</div>
        <div class="l">percent of a full house it moves a forecast, on average, about ${fmt(seats(s.moves))} seats; give or take ${s.se.toFixed(2)}</div>
        <div class="l">Raised ${up(s)} and lowered ${down(s)} of ${s.x.length} test games</div>
        ${h ? `<div class="l">Extra miss when hidden: ${h.points.toFixed(2)}</div>` : ""}<div class="l">Known: ${KNOWN(s.key).toLowerCase()}</div>`), c); });
  }
  function inputsTwin(c, elm) {
    const heads = [{t: "Input", c: "t"}, {t: "Moves"}, {t: "Give or take", c: "opt"}, {t: "Raises it in", c: "opt"},
      {t: "Lowers it in", c: "opt"}, {t: "Extra miss when hidden"}, {t: "Known", c: "t opt"}];
    tablePager(elm, c, heads, SW.map(s => [s.name, s.moves.toFixed(3), s.se.toFixed(3), `${up(s)} games`, `${down(s)} games`,
      hidden[s.key] ? hidden[s.key].points.toFixed(3) : "not measured", KNOWN(s.key)]), "Inputs");
  }

  /* ---------- 4. which visitors come with bigger crowds ---------- */
  const best = D.visitors[0], worst = D.visitors[D.visitors.length - 1], VF = D.visitor_frame;
  function visitors(stage, c) {
    const V = D.visitors, top = Math.max(...V.map(v => Math.abs(v.lift)));
    const n = Math.min(Math.floor(V.length / 2), c.narrow ? Math.max(2, Math.floor((c.H - 170) / 2 / 44)) : Math.max(5, Math.floor((c.H - 80) / 46)));
    const list = (title, rows) => `<div class="list" style="--hue:var(--cyan)"><h3>${title}</h3>
      <div class="lhead"><span></span><span></span><span><span>Lift</span><span>Give or take</span></span></div><div class="rows">` +
      rows.map((v, i) => `<div class="brow" tabindex="0" data-t="${v.team}"><span class="bl">${v.name}</span>
        <span class="track"><i style="width:${Math.abs(v.lift) / top * 100}%;background:${heat(v.step)};animation-delay:${i * 50}ms"></i></span>
        <span class="bv"><span>${signed(v.lift)}</span><span>${v.se.toFixed(2)}</span></span></div>`).join("") + `</div></div>`;
    stage.innerHTML = `<div class="lists" style="--cols:${c.narrow ? 1 : 2};--lab:${c.narrow ? 130 : 150}px;--val:${c.narrow ? 130 : 200}px">` +
      list(`Top ${n} of ${V.length}: bigger crowd${c.narrow ? "s" : " when they visit"}`, V.slice(0, n)) +
      list(`Bottom ${n} of ${V.length}: smaller crowd${c.narrow ? "s" : " when they visit"}`, V.slice(-n).reverse()) + `</div>`;
    stage.querySelectorAll(".brow").forEach(node => { const v = V.find(t => t.team === node.dataset.t);
      hover(node, () => c.tipAt(node, `<div class="l">When the ${v.name} visit</div>
        <div class="big">${swatch(signed(v.lift), v.step)}</div><div class="l">percent of a full house, about ${fmt(Math.abs(seats(v.lift)))} seats</div>
        <div class="l">Give or take ${v.se.toFixed(2)}, ${v.n} road games</div>
        <div class="l">Average visitor ${VF.mean.toFixed(2)}, spread ${VF.sd.toFixed(2)}. z ${signed(v.z)}</div>`), c); });
  }
  function visitorsTwin(c, elm) {
    tablePager(elm, c, c.narrow ? [{t: "Visitor", c: "t"}, {t: "Lift"}, {t: "Give"}, {t: "Games"}]
      : [{t: "Visitor", c: "t"}, {t: "Lift, percent of a house"}, {t: "Give or take"}, {t: "Road games"}],
      D.visitors.map(v => [v.name, swatch(signed(v.lift), v.step), v.se.toFixed(2), v.n]), "Visitors");
  }

  /* ---------- 5. Miami this season: the forecast against the crowd that came ---------- */
  // the forecasts written before their games: the first one written for a game is the one that is scored, for good
  const firstWritten = D.miami.filter(g => g.written);
  const ahead = firstWritten.map(g => g.written.days_ahead), noLine = firstWritten.every(g => g.written.line === "none yet");
  const WS = D.written_score || {scored: 0, to_play: firstWritten.length, inside: 0, mean_miss_seats: null};
  const signedSeats = v => (v < 0 ? "\u2212" : "+") + fmt(Math.abs(v));      // a real minus sign
  const missWords = w => `${w.miss === 0 ? "spot on" : (w.miss > 0 ? fmt(w.miss) + " more came" : fmt(-w.miss) + " fewer came")}, ${w.inside ? "inside" : "outside"} the bar`;
  function miami(stage, c) {
    if (!stage.dataset.paged && (c.H - 46) / D.miami.length < 44) {
      const parts = [["Played", D.miami.filter(g => g.played)], ["To play", D.miami.filter(g => !g.played)]].filter(p => p[1].length);
      pager(stage, () => parts.length, (body, at) => {
        body.style.position = "relative"; body.dataset.paged = "1"; body.innerHTML = "";
        drawMiami(body, {...c, H: body.clientHeight, W: body.clientWidth}, parts[at][1]);
      }, at => `<b>${parts[at][0]}</b>, ${parts[at][1].length} games, page ${at + 1} of ${parts.length}`);
      return;
    }
    drawMiami(stage, c, D.miami);
  }
  function drawMiami(stage, c, G) {
    const {W, H, add} = svg(stage), narrow = c.narrow;
    const L = narrow ? 146 : 300, R = narrow ? 70 : 190, T = 40, B = 6, rowH = (H - T - B) / G.length;
    const lo = 52000, hi = 68000, x = v => L + (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * (W - L - R);
    const game = Object.fromEntries(C.games.map(g => [g.date, g]));
    for (let v = 55000; v <= 65000; v += 5000) {
      add("line", {x1: x(v), x2: x(v), y1: T - 6, y2: H - B, stroke: "rgba(125,211,252,.13)"});
      add("text", {x: x(v), y: 22, "text-anchor": "middle"}, narrow ? v / 1000 + "k" : fmt(v));
    }
    add("line", {x1: x(FULL), x2: x(FULL), y1: T - 6, y2: H - B, stroke: "#67E8F9", "stroke-width": 2.5, "stroke-dasharray": "9 7", opacity: .85});
    add("text", {x: x(FULL) + 8, y: 22, class: "fullw"}, "FULL");
    G.forEach((g, i) => {
      const cy = T + rowH * (i + .5), bh = Math.min(24, rowH * .46), w = g.written, came = game[g.date];
      // an unplayed game with no forecast written yet shows the model's number now, in grey, never as a written one
      const m = w || {crowd: g.week_pred, lo: g.lo, hi: g.hi}, said = w ? "forecast" : "model today, not written down";
      const scored = g.played && w, later = !g.played && w && g.latest && g.latest.crowd !== w.crowd ? g.latest : null;
      const gone = {"awaiting crowd": narrow ? "played" : "played, crowd not in yet",
                    "no crowd": narrow ? "no crowd" : "played, no crowd published"}[g.status];
      const row = add("g", {class: "dot", tabindex: 0, role: "img", "aria-label": scored
        ? `${g.day}, ${g.opp}: forecast ${fmt(w.crowd)}, ${fmt(g.actual)} came, ${missWords(w)}. Tier ${g.tier}.`
        : g.played ? `${g.day}, ${g.opp}: ${fmt(g.actual)} came. Tier ${g.tier}.`
        : `${g.day}, ${g.opp}: ${said} ${fmt(m.crowd)}, between ${fmt(m.lo)} and ${fmt(m.hi)}. Tier ${g.tier}.`});
      row.appendChild(el("rect", {x: 0, y: cy - rowH / 2, width: W, height: rowH, fill: i % 2 ? "rgba(255,255,255,.03)" : "transparent"}));
      row.appendChild(el("text", {x: 12, y: narrow ? cy + 6 : cy - 2, class: "big"}, g.opp));
      if (!narrow) row.appendChild(el("text", {x: 12, y: cy + 19, fill: "#AEBACD"}, `${g.day}, week ${g.week}`));
      const tx = L - (narrow ? 34 : 64), tw = narrow ? 28 : 44;      // a plain letter chip: the tier's model did not pass its test
      row.appendChild(el("rect", {x: tx, y: cy - 15, width: tw, height: 30, rx: 8, fill: NONE, stroke: "rgba(255,255,255,.45)", "stroke-width": 1.5}));
      row.appendChild(el("text", {x: tx + tw / 2, y: cy + 7, "text-anchor": "middle", class: "big"}, g.tier));
      row.appendChild(el("rect", {x: x(lo), y: cy - bh / 2, width: x(hi) - x(lo), height: bh, rx: 6, fill: "rgba(255,255,255,.045)"}));
      const fact = !w;                       // no forecast was written before this game: the model's number after the fact
      const band = fact ? {lo: g.lo, hi: g.hi, mid: g.week_pred} : {lo: w.lo, hi: w.hi, mid: w.crowd};
      row.appendChild(el("rect", {x: x(band.lo), y: cy - bh / 2, width: Math.max(3, x(band.hi) - x(band.lo)), height: bh, rx: 6, class: "grow",
        style: `animation-delay:${i * 60}ms`, fill: fact ? "rgba(174,186,205,.20)" : "rgba(103,232,249,.26)",
        stroke: fact ? "rgba(174,186,205,.55)" : "#67E8F9", "stroke-width": 1.5, "stroke-dasharray": fact ? "5 4" : null}));
      row.appendChild(el("line", {x1: x(band.mid), x2: x(band.mid), y1: cy - bh / 2 - 4, y2: cy + bh / 2 + 4,
        stroke: fact ? "#AEBACD" : "#67E8F9", "stroke-width": 4, "stroke-linecap": "round"}));
      if (later) row.appendChild(el("line", {x1: x(later.crowd), x2: x(later.crowd), y1: cy - bh / 2 - 7, y2: cy + bh / 2 + 7,
        stroke: "#FBBF24", "stroke-width": 3, "stroke-linecap": "round", "stroke-dasharray": "3 3"}));
      if (g.played) row.appendChild(el("circle", {cx: x(g.actual), cy, r: 9, fill: came ? heat(came.k) : "#FFFFFF", class: "m",
        stroke: "rgba(10,14,20,.9)", "stroke-width": 2, filter: "url(#glow)", style: `animation-delay:${i * 60}ms`}));
      row.appendChild(el("text", {x: W - 10, y: scored && !narrow ? cy - 2 : cy + 6, "text-anchor": "end", class: "num", style: g.played ? null : "fill:#67E8F9"},
        (gone || fmt(g.played ? g.actual : m.crowd) + (narrow ? "" : g.played ? " came" : w ? " forecast" : " model"))));
      if (scored && !narrow) row.appendChild(el("text", {x: W - 10, y: cy + 19, "text-anchor": "end", fill: w.inside ? "#5EEAD4" : "#FBBF24"},
        `${signedSeats(w.miss)}, ${w.inside ? "inside" : "outside"}`));
      hover(row, () => c.tip(`<div class="l">${g.weekday} ${g.day}, ${g.opp}</div>
        <div class="big">${fmt(g.played ? g.actual : m.crowd)}</div>
        <div class="l">${scored ? `came. Forecast ${fmt(w.crowd)}, written ${w.days_ahead} days ahead: ${missWords(w)}`
          : g.played ? (came ? swatch(came.share + " percent of full", came.k) : "came") + " The model, after the fact: " + fmt(g.week_pred)
          : w ? `forecast, ${fmt(w.lo)} to ${fmt(w.hi)}, written ${w.days_ahead} days ahead`
          : `${said}, ${fmt(m.lo)} to ${fmt(m.hi)}${gone ? ": " + gone : ""}`}</div>
        ${later ? `<div class="l">Today's forecast: ${fmt(later.crowd)}, ${later.days_ahead} days ahead. The first one written is the one scored.</div>` : ""}
        <div class="l">Tier ${g.tier}: schedule model ${fmt(g.sched)}, z ${signed(g.tier_z)} in Miami's ${D.tier_frame.n} home games</div>`, x(band.mid), cy), c);
    });
  }
  function miamiTwin(c, elm) {
    tablePager(elm, c, [{t: "Visitor", c: "t"}, {t: "Date", c: "t opt"}, {t: "Tier", c: "opt"}, {t: "Model"},
      {t: "Low", c: "opt"}, {t: "High", c: "opt"}, {t: "Came"}, {t: "Miss", c: "opt"}, {t: "The model's number is", c: "t"}],
      D.miami.map(g => { const w = g.written, m = w || {crowd: g.week_pred, lo: g.lo, hi: g.hi};
        return [g.opp, g.day, plain(g.tier), fmt(m.crowd), fmt(m.lo), fmt(m.hi), g.played ? fmt(g.actual) : "to play",
          g.played && w ? `${signedSeats(w.miss)}, ${w.inside ? "inside" : "outside"}` : "not scored",
          w ? (c.narrow ? "written " : "a forecast written ") + day(w.made_at) : "after the fact"]; }), "Games");
  }

  /* ---------- 6. the SQL, a page at a time ---------- */
  const KEY = /('[^']*')|\b(CREATE TABLE|SELECT|DISTINCT|FROM|WHERE|LEFT JOIN|JOIN|ON|AS|AND|OR|CASE|WHEN|THEN|ELSE|END|GROUP BY|ORDER BY|PARTITION BY|OVER|WINDOW|ROWS BETWEEN|UNBOUNDED PRECEDING|PRECEDING|WITH|UNION ALL|HAVING|IS NOT NULL|IS NULL|NULL|IN|LIMIT|BETWEEN|DESC|CAST|NULLIF|COUNT|SUM|AVG|MAX|MIN|ABS|LAG|ROW_NUMBER)\b/g;
  const paint = line => {
    const at = line.indexOf("--"), code = at < 0 ? line : line.slice(0, at), note = at < 0 ? "" : line.slice(at);
    return esc(code).replace(KEY, (m, str, kw) => str ? `<span class="s">${str}</span>` : `<span class="k">${kw}</span>`) +
      (note ? `<span class="c">${esc(note)}</span>` : "");
  };
  function sql(stage, c) {
    let pages = null;
    const tidy = line => c.narrow ? line.replace(/(\S) {2,}/g, "$1 ").replace(/^ +/, m => " ".repeat(Math.min(2, m.length))) : line;
    const build = body => {
      const perPage = Math.max(6, Math.floor((body.clientHeight - 16) / 22.1));
      const out = [];
      body.innerHTML = '<pre class="code" id="pg-probe"></pre>';
      const probe = $("pg-probe"), fits = lines => { probe.textContent = lines.map(tidy).join("\n"); return probe.offsetHeight <= body.clientHeight; };
      D.sql.forEach(st => {
        let cur = [];
        st.lines.forEach(line => {
          if (cur.length && (c.narrow ? !fits(cur.concat([line])) : cur.length >= perPage)) { out.push({st, lines: cur}); cur = []; }
          cur.push(line);
        });
        if (cur.length) out.push({st, lines: cur});
      });
      return out;
    };
    const get = () => pages || (pages = build($("pg-body")));
    pager(stage, () => get().length,
      (body, at) => { body.innerHTML = `<pre class="code">${get()[at].lines.map(tidy).map(paint).join("\n")}</pre>`; },
      (at, n) => c.narrow ? `<b>${get()[at].st.name}</b>, ${at + 1} of ${n}`
        : `<b>${get()[at].st.file}</b>, ${get()[at].st.name}, page ${at + 1} of ${n}`);
  }

  /* ---------- 7. the limits ---------- */
  const LIMITS = [
    ["A crowd figure is tickets out", "Announced attendance is generally tickets distributed, not people through the gate. Not checked here.", "var(--cyan)"],
    ["A full house hides the rest", `Half of the ${fmt(D.counts.played)} games reach ${D.share.median} percent of full or more. Demand above full is not seen.`, "var(--amber)"],
    ["Full is read from crowds", `The feed has no seat counts. Full is the largest crowd of the last three seasons. ${D.layouts.length} stadium changes found by rule are in the table.`, "var(--teal)"],
    ["No prices", "The ticket feeds do not clearly allow a stored price history under their terms, so the tiers rest on crowds alone.", "var(--coral)"],
    ["Some games are left out", `2020 (crowd limits), seasons in a new or rebuilt stadium, one-off sites, and ${D.counts.no_crowd} games with no crowd in the feed.`, "var(--blue)"],
    [`${count(2 - passed)} test${2 - passed === 1 ? "" : "s"} failed`, "At schedule release, last season's crowd beat the model. It is reported as it is, not tuned again.", "var(--lime)"],
    ["The betting line is the closing line", "Known at kickoff, not a week out; the score without it is not measured. Kickoff day and hour are the final slot.", "var(--pink)"],
    ["The forecasts were written early", `${ahead.length ? Math.min(...ahead) + " to " + Math.max(...ahead) : "Some"} days ahead${noLine ? ", with no betting line yet" : ""}. The scorecard tested the model the week of each game.`, "var(--cyan)"],
  ];
  const card = (l, i) => `<article class="card" style="--hue:${l[2]}"><span class="cno" aria-hidden="true">${i + 1}</span>
    <div class="ctx"><h3>${l[0]}</h3><p>${l[1]}</p></div></article>`;
  function limits(stage, c) {
    if (!c.narrow && c.H >= 420) { stage.innerHTML = `<div class="cards" style="--cols:2">${LIMITS.map(card).join("")}</div>`; return; }
    const each = c.narrow ? 2 : 4, cols = c.narrow ? 1 : 2;
    pager(stage, () => Math.ceil(LIMITS.length / each),
      (body, at) => { body.innerHTML = `<div class="cards" style="--cols:${cols}">${LIMITS.slice(at * each, at * each + each).map((l, i) => card(l, at * each + i)).join("")}</div>`; },
      at => `Limits <b>${at * each + 1} to ${Math.min(LIMITS.length, at * each + each)}</b> of ${LIMITS.length}`);
  }
  function limitsTwin(c, elm) {
    tablePager(elm, c, [{t: "Team", c: "t"}, {t: "Season"}, {t: "What changed", c: "t"}, {t: "Biggest crowd", c: "opt"}],
      D.layouts.map(r => [r.name, r.season, r.change.replace(/^./, m => m.toUpperCase()), fmt(r.max)]), "Stadium changes");
  }

  const band = `${D.band_inside} percent of ${fmt(D.counts.holdout)} past games`;
  Lab.page({page: "demand", commit: D.commit, asof: D.asof, tabs: [
    {id: "crowds", label: "Crowds", render: crowds, twin: crowdsTwin,
      read: `In <b>${fullSeasons} of ${C.seasons.length}</b> seasons the average crowd was 97 percent of full or more. Under 90 percent: <b>${softList}</b>.`,
      foot: () => rampHtml("Emptier", "Full", kLo, kHi) +
        `<span>Colour: how far a game sits from Miami's usual ${C.mean} percent full (${C.n} games, spread ${C.sd}).</span>` +
        src("Full: the largest crowd in each stadium layout. ESPN scoreboard feed. 2020 left out.")},
    {id: "scorecard", label: "Scorecard", render: scorecard, twin: scorecardTwin,
      read: `<b>${count(passed)} of the two tests passed.</b> In season the model wins by about ${fmt(seats(week.gain))} seats a game: past its mark, and tiny.`,
      foot: () => `<span>Bars: average miss, in percent of a full house (1 percent is about ${fmt(seats(1))} seats); shorter is better. Pass mark, written first: a gain bigger than its own give or take.</span>` +
        src(`Fitted on ${fmt(D.counts.train)} games, ${D.counts.train_seasons}. Every run is logged; first logged ${day(D.score_log.first)}.`)},
    {id: "inputs", label: "Inputs", render: inputs, twin: inputsTwin,
      read: `<b>${SW[0].name}</b> moves a forecast most: ${SW[0].moves.toFixed(2)} percent of a house a game, about ${fmt(seats(SW[0].moves))} seats. The records add little once the model has the crowds.`,
      foot: () => `<span class="ramp"><span>This input lower</span><span class="sws">${TEND.map(t => `<i style="background:${t}"></i>`).join("")}</span><span>higher</span></span>` +
        `<span>Each dot is one of ${fmt(D.swarm_n)} test games, 2024 and 2025. Prediction, not cause.</span>` +
        src("Week of the game model. Attributions are exact for this kind of model (SHAP).")},
    {id: "visitors", label: "Visitors", render: visitors, twin: visitorsTwin,
      read: `Crowds run <b>${best.lift.toFixed(1)} percent of a house higher</b> when the ${best.name} visit and <b>${Math.abs(worst.lift).toFixed(1)} lower</b> for the ${worst.name}: the two ends of ${D.visitors.length} teams.`,
      foot: () => rampHtml("Smaller crowd", "Bigger") +
        `<span>Colour: how far a visitor sits from the average visitor (${VF.n} teams, average ${VF.mean.toFixed(2)}, spread ${VF.sd.toFixed(2)}).</span>` +
        src("Prediction, not cause. Road games, 2023 to 2025, against each host's own season average.")},
    {id: "miami", label: "Miami 2026", render: miami, twin: miamiTwin,
      read: WS.scored
        ? `<b>${WS.scored} of ${WS.scored + WS.to_play}</b> written forecasts scored: ${WS.inside} landed inside the bar, off by <b>${fmt(WS.mean_miss_seats)} seats</b> on average.${WS.to_play ? ` ${WS.to_play} still to play.` : ""}`
        : `${firstWritten.length} crowds <b>written down on ${firstWritten.length ? day(firstWritten[0].written.made_at) : "record"}</b>, ${ahead.length ? Math.min(...ahead) + " to " + Math.max(...ahead) : "some"} days ahead${noLine ? ", with no betting line yet" : ""}. Each is scored when its game ends.`,
      foot: () => `<span class="key"><i style="background:rgba(103,232,249,.5);border:1px solid #67E8F9"></i>Written forecast: 4 in 5 crowds should land inside the bar (${band} did)</span>
        <span class="key"><i style="background:rgba(174,186,205,.3);border:1px dashed #AEBACD"></i>The model after the fact, not a forecast</span>` +
        (D.miami.some(g => !g.played && g.latest && g.latest.crowd !== g.written.crowd) ? `<span class="key"><i style="background:#FBBF24;width:4px"></i>Today's forecast</span>` : "") +
        rampHtml("Came: emptier", "full", kLo, kHi) +
        src(`Tiers come from the schedule model, which did not beat the simple guess. A to D span ${fmt(D.tier_span_seats)} seats.`)},
    {id: "sql", label: "SQL", render: sql, twin: null,
      read: "Every input is built in SQL from games played <b>before</b> the one it describes.",
      foot: () => src("SQLite. The files are in the repository's sql folder and run in order.")},
    {id: "limits", label: "Limits", render: limits, twin: limitsTwin,
      read: "What this study <b>cannot see</b>.",
      foot: () => src("The table lists every stadium change the rule found.")},
  ]});
})();
