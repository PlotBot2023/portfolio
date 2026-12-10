/* Revenue lab kit: tabs, the picture and table switch, the tooltip, and small drawing helpers.
   A page calls Lab.page({tabs}) with one entry per tab:
     {id, label, read, render(stage, ctx), twin(ctx) -> html or null, foot(ctx) -> html} */
window.Lab = (() => {
  const NS = "http://www.w3.org/2000/svg";
  const $ = id => document.getElementById(id);
  const fmt = n => Number(n).toLocaleString("en-US");
  const signed = (v, d = 2) => (v < 0 ? "−" : "+") + Math.abs(v).toFixed(d);   // a real minus sign
  const esc = s => String(s).replace(/[<>"]/g, c => ({"<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));

  const el = (tag, attrs, text) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  };

  // the result heat: red worst to green best, stepped by z. The colours and cuts come from assets/heat.js, the one
  // copy the build writes from tools/heat.py.
  const RAMP = window.HEAT.ramp, CUTS = window.HEAT.cuts;
  const heat = step => RAMP[4 + Math.max(-4, Math.min(4, step))];
  const zStep = z => { const k = CUTS.filter(c => Math.abs(z) >= c).length; return z > 0 ? k : -k; };
  // a legend shows only the steps its chart reaches, so each end label sits by a colour that is really drawn
  const rampHtml = (lo, hi, from = -4, to = 4) => `<span class="ramp"><span>${lo}</span><span class="sws">` +
    RAMP.slice(4 + from, 5 + to).map(c => `<i style="background:${c}"></i>`).join("") + `</span><span>${hi}</span></span>`;
  const TEND = window.HEAT.tend, tend = step => TEND[4 + Math.max(-4, Math.min(4, step))];   // how much, not how good
  const NONE = "rgba(255,255,255,.16)";      // a mark that carries no measured step

  const GLOW = `<filter id="glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3.2" result="b"/>
    <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <linearGradient id="soft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(251,191,36,.20)"/>
    <stop offset="1" stop-color="rgba(251,191,36,.02)"/></linearGradient>`;

  function svg(stage) {
    const W = stage.clientWidth, H = stage.clientHeight;
    const s = el("svg", {class: "chart", viewBox: `0 0 ${W} ${H}`});
    s.appendChild(el("defs", {})).innerHTML = GLOW;
    stage.appendChild(s);
    return {s, W, H, add: (tag, attrs, text) => s.appendChild(el(tag, attrs, text))};
  }

  const table = (heads, rows) => "<table><thead><tr>" +
    heads.map(h => `<th scope="col" class="${h.c || ""}">${h.t}</th>`).join("") + "</tr></thead><tbody>" +
    rows.map(r => "<tr>" + r.map((v, i) => `<td class="${heads[i].c || ""}">${v}</td>`).join("") + "</tr>").join("") +
    "</tbody></table>";
  // a heat chip never rests on colour alone: a mark says above, below or about the middle, beside the number
  const GLYPH = step => `<span aria-hidden="true">${step > 0 ? "\u25B2" : step < 0 ? "\u25BC" : "\u2248"}</span> `;
  const swatch = (text, step, glyph = true) => `<span class="sw" style="background:${heat(step)}">${glyph ? GLYPH(step) : ""}${text}</span>`;
  const plain = text => `<span class="sw none">${text}</span>`;

  // a table too long for its panel is paged, never cut: every row can be reached
  function tablePager(elm, c, heads, rows, what) {
    const cols = c.narrow ? 1 : rows.length > 12 ? 2 : 1;
    const part = list => Array.from({length: cols}, (_, i) => list.slice(i * Math.ceil(list.length / cols), (i + 1) * Math.ceil(list.length / cols)))
      .filter(x => x.length).map(x => table(heads, x)).join("");
    if (!c.narrow && rows.length <= 12) { elm.innerHTML = part(rows); return; }
    let pages = null;
    const build = body => {                 // fill each page until one more row would not fit
      const out = [], guess = Math.max(3, Math.floor((body.clientHeight - 40) / 27)) * cols;
      for (let i = 0; i < rows.length;) {
        let k = Math.min(guess, rows.length - i);
        for (;;) {
          body.innerHTML = `<div class="cols">${part(rows.slice(i, i + k))}</div>`;
          if (k <= 1 || body.firstElementChild.scrollHeight <= body.clientHeight) break;
          k -= cols;
        }
        k = Math.max(1, k); out.push([i, i + k]); i += k;
      }
      return out;
    };
    const get = () => pages || (pages = build($("pg-body")));
    pager(elm, () => get().length,
      (body, at) => { body.innerHTML = `<div class="cols">${part(rows.slice(...get()[at]))}</div>`; },
      at => c.narrow ? `<b>${get()[at][0] + 1} to ${get()[at][1]}</b> of ${rows.length}`
        : `<b>${what}</b> ${get()[at][0] + 1} to ${get()[at][1]} of ${rows.length}`);
  }

  // split rows into pages that fit: fill(page) draws a page and returns false when it overflows
  function pager(stage, count, draw, label) {
    stage.innerHTML = `<div class="paged"><div class="pager"><span class="where" id="pg-where"></span>
      <span class="sp"></span><button type="button" id="pg-prev">Back</button><button type="button" id="pg-next">Next</button></div>
      <div id="pg-body" style="min-height:0;overflow:hidden"></div></div>`;
    let at = 0;
    const show = () => {
      at = Math.max(0, Math.min(count() - 1, at));
      draw($("pg-body"), at);
      $("pg-where").innerHTML = label(at, count());
      $("pg-prev").disabled = at === 0; $("pg-next").disabled = at >= count() - 1;
    };
    $("pg-prev").onclick = () => { at--; show(); };
    $("pg-next").onclick = () => { at++; show(); };
    show();
  }

  // The owner's note on a section. window.NOTES comes from assets/notes.js. On the public site a section with a
  // note shows a Note button; on the owner's desk (window.DESK) the same sheet is an editor.
  function noteControl(host, cover) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "home note-btn"; b.id = "b-note"; b.hidden = true;
    host.insertBefore(b, host.firstChild);
    const sheet = document.createElement("div");
    sheet.className = "sheet"; sheet.hidden = true; sheet.setAttribute("role", "dialog");
    cover.appendChild(sheet);
    let key = "", label = "";
    const mine = () => (window.NOTES || {})[key];
    const refresh = () => {
      const has = !!(mine() && mine().text);
      b.hidden = !has && !window.DESK;
      b.textContent = has ? "Note" : "Add a note"; b.classList.toggle("has", has);
    };
    const close = () => { sheet.hidden = true; };
    const open = () => {
      const n = mine() || {text: "", saved: ""}, desk = window.DESK;
      sheet.setAttribute("aria-label", "Note on " + label);
      sheet.hidden = false;
      if (!desk) {
        sheet.innerHTML = `<div class="sheet-card"><div class="eyebrow">Analyst's note</div><h2>${esc(label)}</h2>
          <p class="note-text">${esc(n.text)}</p>
          <div class="sheet-row"><span class="nline">Written ${esc(n.saved)}</span><span class="sp"></span>
          <button type="button" class="home" id="note-close">Close</button></div></div>`;
        $("note-close").onclick = close; $("note-close").focus();
        return;
      }
      sheet.innerHTML = `<div class="sheet-card"><div class="eyebrow">My note, shown to readers once published</div><h2>${esc(label)}</h2>
        <textarea id="note-text" maxlength="${desk.limit}" aria-label="Note on ${esc(label)}">${esc(n.text)}</textarea>
        <div class="sheet-row"><span class="nline" id="note-count"></span><span class="sp"></span>
        <button type="button" class="home primary" id="note-save">Save</button>
        <button type="button" class="home" id="note-del">Remove</button>
        <button type="button" class="home" id="note-close">Close</button></div></div>`;
      const box = $("note-text"), count = () => { $("note-count").textContent = `${box.value.length} of ${desk.limit} characters`; };
      const save = async text => {
        const r = await desk.save(key, text);
        if (!r.ok) { $("note-count").textContent = r.error || "Not saved."; return; }
        window.NOTES = r.notes; refresh();
        $("note-count").textContent = text ? "Saved. Press Publish to send it to the public site." : "Removed.";
        sheet.firstElementChild.classList.remove("flash"); void sheet.offsetWidth; sheet.firstElementChild.classList.add("flash");
      };
      box.oninput = count; count(); box.focus();
      $("note-save").onclick = () => save(box.value);
      $("note-del").onclick = () => { box.value = ""; save(""); };
      $("note-close").onclick = close;
    };
    b.onclick = () => (sheet.hidden ? open() : close());
    document.addEventListener("desk", refresh);
    document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
    return {set(k, l) { key = k; label = l; close(); refresh(); }};
  }

  function page(cfg) {
    const tabs = cfg.tabs, panel = $("panel"), well = $("well"), stage = $("stage"), twin = $("twin"), tip = $("tip");
    const bar = $("tabs"), mode = $("mode");
    let current = tabs[0], tableOn = false;
    const note = cfg.notes === false ? {set() {}} : noteControl(document.querySelector(".acts"), panel);   // the guide has no notes

    tabs.forEach(t => {
      const b = document.createElement("button");
      b.type = "button"; b.id = "tab-" + t.id; b.textContent = t.label; b.setAttribute("aria-pressed", "false");
      b.onclick = () => select(t.id, true);
      bar.appendChild(b);
    });

    const ctx = () => ({W: well.clientWidth, H: well.clientHeight, narrow: window.innerWidth <= 760,
      tipAt: (node, html) => { const r = node.getBoundingClientRect(), w = well.getBoundingClientRect();
        ctx().tip(html, r.left - w.left + Math.min(r.width, 420) / 2, r.top - w.top + r.height / 2); },
      tip: (html, x, y) => {
        if (html == null) { tip.style.display = "none"; return; }
        tip.innerHTML = html; tip.style.display = "block";
        tip.style.left = Math.min(well.clientWidth - tip.offsetWidth - 8, Math.max(8, x + 16)) + "px";
        tip.style.top = Math.min(well.clientHeight - tip.offsetHeight - 8, Math.max(8, y - 60)) + "px";
      }});

    function paint(fresh) {
      const c = ctx();
      if (!c.W || !c.H) return;
      const has = !!current.twin;
      mode.style.visibility = has ? "visible" : "hidden";
      if (!has) tableOn = false;
      panel.classList.toggle("show-twin", tableOn);
      $("b-chart").setAttribute("aria-pressed", String(!tableOn)); $("b-table").setAttribute("aria-pressed", String(tableOn));
      tip.style.display = "none";
      if (tableOn) {                       // a twin is a string of tables, or it draws itself (a paged table)
        stage.innerHTML = ""; twin.innerHTML = "";
        const out = current.twin(c, twin);
        if (typeof out === "string") twin.innerHTML = out;
        return;
      }
      stage.innerHTML = "";
      if (fresh) { stage.style.animation = "none"; void stage.offsetWidth; stage.style.animation = ""; }
      current.render(stage, c);
    }

    function select(id, push) {
      current = tabs.find(t => t.id === id) || tabs[0];
      tabs.forEach(t => $("tab-" + t.id).setAttribute("aria-pressed", String(t === current)));
      $("read").innerHTML = current.read;
      $("foot").innerHTML = (current.foot ? current.foot(ctx()) : "") +
        (cfg.commit ? `<span class="pc">As of ${cfg.asof}. Commit ${cfg.commit}.</span>` : "");
      panel.setAttribute("aria-label", current.label);
      note.set(cfg.page + ":" + current.id, current.label);
      if (push) history.replaceState(null, "", "#tab=" + current.id);
      paint(true);
    }

    $("b-chart").onclick = () => { tableOn = false; paint(true); };
    $("b-table").onclick = () => { tableOn = true; paint(true); };
    let timer;
    new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(() => paint(false), 60); }).observe(well);
    const fromHash = () => select((location.hash.match(/tab=([\w-]+)/) || [])[1] || tabs[0].id, false);
    window.addEventListener("hashchange", fromHash);
    fromHash();
  }

  return {$, el, svg, fmt, signed, esc, heat, tend, TEND, zStep, rampHtml, table, swatch, plain, pager, tablePager, page, noteControl, NONE};
})();
