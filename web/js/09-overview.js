// ---- wide screens: a slow drift of PlayStation symbols in the empty space either side of the app ----
(function(){
  const cv = $("ambient");
  if (!cv || !cv.getContext) return;
  const ctx = cv.getContext("2d"), reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let W = 0, H = 0, dpr = 1, left = 0, right = 0, parts = [], raf = 0, last = 0, cols = [];
  const MIN_GUTTER = 150;
  const readColors = () => { const cs = getComputedStyle(document.documentElement); cols = ["--tri", "--cir", "--cro", "--squ"].map(v => cs.getPropertyValue(v).trim() || "#fff"); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  function spawn(side, atStart){
    const gw = side ? right : left, x0 = side ? W - right : 0;
    return { side, x: x0 + rnd(.12, .88) * gw, y: atStart ? rnd(0, H) : H + 60, sz: rnd(14, 44), v: rnd(10, 26), sw: rnd(8, 26), ph: rnd(0, 6.28), rot: rnd(0, 6.28), vr: rnd(-.35, .35), shape: (Math.random() * 4) | 0, a: rnd(.18, .42), t: 0 };
  }
  function layout(){
    const m = document.querySelector("main");
    if (!m) return;
    const r = m.getBoundingClientRect();
    // main changes height whenever the content does (the right panel opening, a scan finishing); that must not
    // scatter the symbols, so only start again when the free space either side or the window really changed.
    const nW = document.documentElement.clientWidth, nH = innerHeight, nL = Math.max(0, r.left - 10), nR = Math.max(0, nW - r.right - 10);
    if (parts.length && nW === W && nH === H && Math.abs(nL - left) < 2 && Math.abs(nR - right) < 2) return;
    W = nW; H = nH; dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    left = Math.max(0, r.left - 10); right = Math.max(0, W - r.right - 10);
    const n = side => Math.round(Math.min(14, (side ? right : left) / 60));
    parts = [];
    for (let i = 0; i < n(0); i++) parts.push(spawn(0, true));
    for (let i = 0; i < n(1); i++) parts.push(spawn(1, true));
    sync();
  }
  function path(p, s){
    ctx.beginPath();
    if (p.shape === 0) { const h = s * .9; ctx.moveTo(0, -h); ctx.lineTo(h * .87, h * .5); ctx.lineTo(-h * .87, h * .5); ctx.closePath(); }
    else if (p.shape === 1) ctx.arc(0, 0, s * .8, 0, 6.2832);
    else if (p.shape === 2) { const h = s * .7; ctx.moveTo(-h, -h); ctx.lineTo(h, h); ctx.moveTo(h, -h); ctx.lineTo(-h, h); }
    else ctx.rect(-s * .7, -s * .7, s * 1.4, s * 1.4);
  }
  function frame(t){
    raf = requestAnimationFrame(frame);
    if (t - last < 33) return;
    if (document.querySelector("main.rail-anim")) { last = t; return; }   // hold still while the side panel moves
    const dt = Math.min(.1, (t - last) / 1000); last = t;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.lineCap = "round";
    const light = document.documentElement.dataset.theme === "light";
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      p.t += dt; p.y -= p.v * dt; p.rot += p.vr * dt;
      const x = p.x + Math.sin(p.ph + p.t * .5) * p.sw;
      if (p.y < -60) { parts[i] = spawn(p.side, false); continue; }
      const edge = Math.min(1, Math.max(0, Math.min(p.y + 40, H - p.y + 40) / 160));   // fade in and out at the top and bottom
      const c = cols[p.shape];
      ctx.save();
      ctx.translate(x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = p.a * edge * (light ? .8 : 1);
      ctx.strokeStyle = c; ctx.shadowColor = c; ctx.shadowBlur = light ? 0 : 14;
      path(p, p.sz); ctx.stroke();
      ctx.restore();
    }
  }
  function sync(){
    const want = left >= MIN_GUTTER && right >= MIN_GUTTER && !reduce.matches && !document.hidden && !document.body.classList.contains("tv-open") && document.body.classList.contains("ready");
    if (want && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    else if (!want && raf) { cancelAnimationFrame(raf); raf = 0; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); }
  }
  readColors();
  addEventListener("resize", layout);
  document.addEventListener("visibilitychange", sync);
  reduce.addEventListener && reduce.addEventListener("change", sync);
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  new MutationObserver(readColors).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  if (window.ResizeObserver) new ResizeObserver(layout).observe(document.querySelector("main"));
  layout();
})();
// ---- right-hand overview panel (wide windows): console status, open tabs, recent and most used, scan details ----
(function(){
  const main = document.querySelector("main"), rail = $("rail"), btn = $("railBtn");
  if (!main || !rail) return;
  const wide = matchMedia("(min-width:1700px)");
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const sig = {};
  const put = (node, key, s, build) => { if (sig[key] === s) return; sig[key] = s; node.textContent = ""; build(node); };
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " d ago"; };
  const openFromRail = (port, name) => {
    const c = activeConn(); if (!c) return;
    bumpUse(port);
    const url = appUrl(c.ip, port);
    if (NATIVE_TABS) Android.openTabs(JSON.stringify([{ url, label: name }])); else window.open(url, "_blank", "noopener");
  };
  const shown = () => wide.matches && SET.rail !== false;

  function renderDash(){
    const c = activeConn(), ls = window.__lastScan;
    let open = 0, known = 0;
    const stOf = (ip, port) => { const k = ip + ":" + port; const a = liveState[k]; return a && a !== "chk" ? a : (pinState[k] === "open" || pinState[k] === "closed" ? pinState[k] : ""); };
    const seenPort = new Set();   // apps that share a port (AnyPad / OmniPad ...) count once, like the tiles do
    if (c) for (const r of appRows()) { if (seenPort.has(r.port)) continue; seenPort.add(r.port); const st = stOf(c.ip, r.port); if (st === "open") { open++; known++; } else if (st === "closed") known++; }
    const s = JSON.stringify([c && c.id, c && c.name, c && c.ip, c && c.state, open, known, ls && ls.n, ls && ls.ip, ls && +ls.at]);
    put($("rDash"), "dash", s, n => {
      if (!c) { n.appendChild(el("p", "hint", "Add your console to see its status here.")); return; }
      const card = el("div", "ccard " + (c.state || "")), head = el("div", "chead"), orb = el("span", "corb"), nm = el("div", "cname");
      orb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="3"/><path d="M7 12h3M8.5 10.5v3"/><circle cx="15" cy="11" r=".9" fill="currentColor"/><circle cx="17" cy="13" r=".9" fill="currentColor"/></svg>';
      nm.append(el("b", null, c.name), el("small", null, c.ip));
      head.append(orb, nm, el("span", "cchip", STATE_TEXT[c.state || ""] || ""));
      card.appendChild(head);
      const grid = el("div", "cstats");
      const a = el("div", "cstat"), num = el("span", "cnum");
      if (known) { num.append(String(open)); num.appendChild(el("small", null, "/ " + known)); }
      else { num.className = "cnum dim"; num.textContent = c.state === "online" ? "Checking\u2026" : "\u2014"; }
      a.append(num, el("span", "clbl", "Apps responding"));
      if (known) { const bar = el("span", "cbar"), f = el("i"); f.style.width = Math.round(open / known * 100) + "%"; bar.appendChild(f); a.appendChild(bar); }
      const b = el("div", "cstat"), t2 = el("span", "cnum");
      if (ls) t2.textContent = ls.at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); else { t2.className = "cnum dim"; t2.textContent = "None yet"; }
      b.append(t2, el("span", "clbl", ls ? "Last scan \u00B7 " + ls.n + (ls.n === 1 ? " app" : " apps") : "Last scan"));
      grid.append(a, b); card.appendChild(grid);
      const bs = el("div", "rbtns");
      const check = el("button", "ghost", "Check now"); check.type = "button"; check.onclick = () => { liveAt = 0; checkConn(c, true); ensureLive(true); }; bs.appendChild(check);
      if (c.state === "standby") { const w = el("button", null, "Scan when it wakes"); w.type = "button"; w.onclick = () => startWake(); bs.appendChild(w); }
      card.appendChild(bs);
      n.appendChild(card);
    });
  }
  // The number comes from the same checks as the dots on the Show all apps list, so it is filled in soon after the app
  // opens, and updated the moment a scan or a check finishes.
  function ensureLive(force){
    const c = activeConn();
    if (!c || c.state !== "online" || scanBusy || document.visibilityState !== "visible" || !$("tv").hidden) return;
    if (!force && Date.now() - liveAt < 45000) return;
    const ip = c.ip; if (!validIp(ip)) return;
    checkAllTiles(parsePorts(portsEl.value), ip, true);
  }
  let liveTimer = 0;
  window.addEventListener("ps5live", () => { clearTimeout(liveTimer); liveTimer = setTimeout(render, 120); });
  function renderTabs(){
    const T = window.__desktopTabs, wrap = $("rTabsWrap");
    if (!T || !T.list) { wrap.hidden = true; return; }
    if (!T.onChange) T.onChange = render;
    const list = T.list();
    wrap.hidden = false;
    put($("rTabs"), "tabs", JSON.stringify(list), n => {
      if (!list.length) { n.appendChild(el("p", "hint", "Nothing is open. Open an app and it stays here while you browse.")); return; }
      const ul = el("ul", "rlist");
      list.forEach((t, i) => {
        let host = ""; try { host = new URL(t.url).host; } catch (e) {}
        const li = el("li", "ritem"), go = el("button", "rgo"), tx = el("span", "tx"), dt = el("span", "dt");
        go.type = "button"; dt.style.setProperty("--c", t.color);
        tx.append(el("span", null, t.label), el("small", null, host));
        go.append(dt, tx); go.onclick = () => T.show(i);
        const x = el("button", "rx", "\u00D7"); x.type = "button"; x.title = "Close tab"; x.setAttribute("aria-label", "Close " + t.label); x.onclick = () => T.close(i);
        li.append(go, x); ul.appendChild(li);
      });
      n.appendChild(ul);
      if (list.length > 1) { const all = el("button", "ghost rall", "Close all"); all.type = "button"; all.onclick = () => T.closeAll(); n.appendChild(all); }
    });
  }
  function renderRecent(){
    const c = activeConn(), used = getUsed(), names = {};
    appRows().forEach(r => { names[r.port] = r.name; });
    const ports = Object.keys(used).filter(p => names[p] !== undefined);
    const recent = ports.slice().sort((a, b) => used[b].t - used[a].t).slice(0, 5);
    const most = ports.slice().sort((a, b) => (used[b].n - used[a].n) || (used[b].t - used[a].t)).slice(0, 5);
    const live = p => !!c && liveState[c.ip + ":" + p] === "open";
    const s = JSON.stringify([c && c.ip, recent.map(p => [p, used[p].t, live(p)]), most.map(p => [p, used[p].n, live(p)]), recent.map(p => names[p]), most.map(p => names[p])]);
    put($("rRecent"), "recent", s, n => {
      if (!ports.length) { n.appendChild(el("p", "hint", "Apps you open show up here, so you can jump back in with one click.")); return; }
      const ICON = {
        clock: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
        flame: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.2 2-4 .2 1.2.8 2 1.6 2.4C10.2 8.6 10.6 5.6 12 3z"/></svg>'
      };
      const top = Math.max(1, ...most.map(p => used[p].n));
      const group = (title, icon, arr, meta, bar) => {
        const h = el("p", "rlbl"); h.innerHTML = ICON[icon]; h.append(title); n.appendChild(h);
        const ul = el("ul", "rlist");
        arr.forEach((p, i) => {
          const sym = SYMBOLS[p % SYMBOLS.length];
          const li = el("li", "ritem app"), go = el("button", "rgo"), tx = el("span", "tx"), bd = el("span", "rbadge");
          li.style.setProperty("--c", sym.c);
          bd.innerHTML = sym.svg;
          if (c && liveState[c.ip + ":" + p] === "open") bd.appendChild(el("i", "live"));
          go.type = "button"; go.disabled = !c;
          tx.append(el("span", null, names[p]), el("small", null, "Port " + p));
          if (bar) { const b = el("span", "rbar"), f = el("i"); f.style.width = Math.max(8, Math.round(used[p].n / top * 100)) + "%"; b.appendChild(f); tx.appendChild(b); }
          const mt = el("span", "rmeta"); if (icon === "clock") mt.innerHTML = ICON.clock.replace('width="15" height="15"', 'width="12" height="12"'); mt.append(meta(p));
          go.append(bd, tx, mt);
          go.onclick = () => openFromRail(+p, names[p]);
          li.appendChild(go); ul.appendChild(li);
        });
        n.appendChild(ul);
      };
      group("Recently opened", "clock", recent, p => ago(used[p].t), false);
      group("Most used", "flame", most, p => used[p].n + (used[p].n === 1 ? " time" : " times"), true);
    });
  }
  function render(){
    if (!shown() || document.visibilityState !== "visible") return;
    renderDash(); renderTabs(); renderRecent();
  }
  function apply(){
    const off = SET.rail === false;
    main.classList.toggle("rail-off", off);
    document.body.classList.toggle("rail-on", wide.matches && !off);
    btn.setAttribute("aria-pressed", String(!off));
    const t = off ? "Show side panel" : "Hide side panel";
    btn.title = t; btn.setAttribute("aria-label", t);
    rail.setAttribute("aria-hidden", String(off));
    render();
  }
  // The column eases open or shut while the panel fades and slides. While it moves the drifting symbols in the background
  // hold still (their glow is the most expensive thing on the page to redraw).
  let railTimer = 0;
  const toggle = () => {
    clearTimeout(railTimer);
    const opening = SET.rail === false;
    SET.rail = opening; saveSet();
    const cs = getComputedStyle(main), inner = main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    main.style.setProperty("--pw", Math.round(opening ? inner - 720 : inner - 360) + "px");   // the middle panel's width once the move is done
    // Tiles glide from where they were to where they end up (instead of jumping), over the same time as the panel.
    const items = Array.from(document.querySelectorAll("#list > li, #list > li > .notice")).filter(li => li.offsetParent), before = items.map(li => li.getBoundingClientRect());
    main.classList.add("rail-anim"); apply();
    if (items.length && items.length < 400) {
      const moves = [];
      items.forEach((li, i) => { const r = li.getBoundingClientRect(), dx = before[i].left - r.left, dy = before[i].top - r.top; if (Math.abs(dx) > 1 || Math.abs(dy) > 1) moves.push([li, dx, dy]); });
      moves.forEach(([li, dx, dy]) => { li.style.transition = "none"; li.style.transform = "translate(" + dx + "px," + dy + "px)"; });
      void main.offsetWidth;
      moves.forEach(([li]) => { li.style.transition = "transform .28s cubic-bezier(.4,0,.2,1)"; li.style.transform = ""; });
      setTimeout(() => moves.forEach(([li]) => { li.style.transition = ""; li.style.transform = ""; }), 340);
    }
    railTimer = setTimeout(() => main.classList.remove("rail-anim"), 340);
  };
  btn.onclick = toggle; $("railClose").onclick = toggle;
  wide.addEventListener && wide.addEventListener("change", apply);
  setInterval(() => { render(); if (shown()) ensureLive(); }, 1500);
  document.addEventListener("visibilitychange", render);
  apply();
})();
