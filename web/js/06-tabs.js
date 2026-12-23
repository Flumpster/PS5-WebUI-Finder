// ---- tab viewer for the Windows app: pages open full screen in tabs inside the app ----
(() => {
  if (!window.__DESKTOP) return;
  const COLORS = ["#5fd0a5", "#ff5c6c", "#6ea4ff", "#f08ac7"], MAX = 40;
  const SYMBDG = ['<path d="M12 4.5 20 18.5H4Z"/>', '<circle cx="12" cy="12" r="7.5"/>', '<path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/>', '<rect x="5" y="5" width="14" height="14" rx="1.5"/>']
    .map(p => '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>');
  const tv = $("tv"), tabsEl = $("tvTabs"), body = $("tvBody"), prog = $("tvProg"), pill = $("tvPill");
  const tabs = [];
  let cur = null, counter = 0;

  const norm = u => u.replace(/\/+$/, "");
  const isPriv = host => {
    const p = host.split(".");
    if (p.length !== 4 || p.some(x => !/^\d{1,3}$/.test(x) || +x > 255)) return false;
    const a = +p[0], b = +p[1];
    return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  };

  function setProg(t){
    if (t !== cur) return;
    prog.className = "tv-prog" + (t.busy ? " run" : " done");
  }
  function updatePill(){
    pill.hidden = !(tv.hidden && tabs.length);
    pill.textContent = tabs.length === 1 ? "1 tab open" : tabs.length + " tabs open";
  }
  // Going back to the finder fades the viewer out over the page (which has to start painting again), instead of cutting.
  let outTimer = 0;
  function minimize(){
    if (tv.hidden || tv.classList.contains("out")) return;
    tv.classList.add("out"); document.body.classList.remove("tv-open"); applyNative();
    clearTimeout(outTimer);
    outTimer = setTimeout(() => { tv.hidden = true; tv.classList.remove("out"); updatePill(); applyNative(); }, 160);
  }
  function showView(){ clearTimeout(outTimer); tv.classList.remove("out"); tv.hidden = false; document.body.classList.add("tv-open"); pill.hidden = true; applyNative(); }

  // On Windows every tab is a real web view laid over the page area (the app tells us where that is and which one shows).
  let nt = false, menuOpen = false, tipOver = false;
  const tinv = (c, a) => { try { return window.__TAURI__.core.invoke(c, a || {}).catch(() => {}); } catch (e) { return Promise.resolve(); } };
  // Real web views don't say whether they can go back, so each tab counts the pages it has loaded and where it is among them.
  function navState(){
    const t = cur, h = t && t.h;
    $("tvBack").classList.toggle("dim", !(h && h.i > 0));
    $("tvFwd").classList.toggle("dim", !(h && h.i < h.n - 1));
  }
  function navGo(dir){
    const t = cur; if (!t || !t.native) return;
    const h = t.h || (t.h = { i: -1, n: 0, pend: null, tm: 0 });
    if (dir === "back" ? !(h.i > 0) : !(h.i < h.n - 1)) return;
    h.pend = dir; clearTimeout(h.tm); h.tm = setTimeout(() => { h.pend = null; }, 4000);
    tinv("tab_nav", { id: t.id, action: dir });
  }
  function navLoaded(id){
    const t = tabs.find(x => x.id === id); if (!t) return;
    const h = t.h || (t.h = { i: -1, n: 0, pend: null, tm: 0 });
    clearTimeout(h.tm);
    if (h.pend === "back") h.i = Math.max(0, h.i - 1);
    else if (h.pend === "forward") h.i = Math.min(h.n - 1, h.i + 1);
    else if (h.pend === "reload") { /* same page */ }
    else { h.i++; h.n = h.i + 1; }
    h.pend = null;
    if (t === cur) navState();
  }
  try { window.__TAURI__.event.listen("tab-loaded", e => navLoaded(e.payload)); } catch (e) {}
  function applyNative(){
    if (!nt) return;
    const r = body.getBoundingClientRect();
    navState();
    tinv("tab_bounds", { x: r.left, y: r.top, w: r.width, h: r.height });
    const show = !!(cur && cur.native && !cur.failed && !tv.hidden && !tv.classList.contains("out") && !menuOpen && !tipOver);
    tinv("tab_show", { id: show ? cur.id : null });
  }
  try {
    window.__TAURI__.core.invoke("native_tabs").then(v => {
      nt = !!v;
      $("tvBack").hidden = $("tvFwd").hidden = !nt;
      applyNative();
    }, () => {});
    let raf = 0;
    new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(applyNative); }).observe(body);
  } catch (e) {}

  function showError(t, state){
    t.failed = true; t.busy = false; setProg(t);
    const u = new URL(t.url);
    const why = state === "timeout"
      ? "It took too long to respond. Check your console is awake and on the same network."
      : "Nothing answered. The app may not be running on your console right now.";
    const st = state === "timeout" ? "Timed out" : "Not answering";
    t.pane.innerHTML = '<div class="tv-err"><div class="tv-card wide">' + SYMS
      + '<h1></h1><div class="where"><span class="cdot offline"></span><span class="wt"></span></div><p class="why"></p>'
      + '<div class="tv-facts"><div><b class="fa"></b><span>Address</span></div><div><b class="fp"></b><span>Port</span></div><div><b class="fs"></b><span>Status</span></div></div>'
      + '<ol class="tv-steps"><li><i>1</i>Check the console is on and not in rest mode.</li><li><i>2</i>Make sure the app is started on the console.</li><li><i>3</i>This PC and the console need to be on the same network.</li></ol>'
      + '<div class="tv-acts"><button class="again" type="button">Try again</button><button class="ghost brw" type="button">Open in the browser</button><button class="ghost fin" type="button">Back to the finder</button></div></div></div>';
    t.pane.querySelector("h1").textContent = "Can\u2019t reach " + t.label;
    t.pane.querySelector(".wt").textContent = u.host;
    t.pane.querySelector(".why").textContent = why;
    t.pane.querySelector(".fa").textContent = u.hostname;
    t.pane.querySelector(".fp").textContent = u.port || (u.protocol === "https:" ? "443" : "80");
    t.pane.querySelector(".fs").textContent = st;
    t.pane.querySelector(".again").onclick = () => loadTab(t);
    t.pane.querySelector(".brw").onclick = () => { try { window.__TAURI__.core.invoke("open_external", { url: t.url }); } catch (e) {} };
    t.pane.querySelector(".fin").onclick = minimize;
  }

  function showNoFrame(t){
    t.failed = true; t.busy = false; setProg(t);
    const u = new URL(t.url);
    t.pane.innerHTML = '<div class="tv-err"><div class="tv-card">' + SYMS
      + '<h1></h1><div class="where"></div>'
      + "<p>This app doesn\u2019t allow itself to be shown inside another page, which is why you may see an error here. It works fine in a window of its own.</p>"
      + '<button class="again" type="button">Open in a window</button>'
      + '<p><button class="ghost brw" type="button">Open in the browser</button></p></div></div>';
    t.pane.querySelector("h1").textContent = t.label;
    t.pane.querySelector(".where").textContent = u.host;
    t.pane.querySelector(".again").onclick = () => { try { window.__TAURI__.core.invoke("open_window", { url: t.url, title: t.label }).catch(() => {}); } catch (e) {} };
    t.pane.querySelector(".brw").onclick = () => { try { window.__TAURI__.core.invoke("open_external", { url: t.url }); } catch (e) {} };
  }

  async function loadTab(t){
    t.loaded = true; t.failed = false; t.busy = true; t.frame = null; t.pane.innerHTML = ""; setProg(t);
    const u = new URL(t.url);
    let r = { state: "open" };
    try { r = await window.__TAURI__.core.invoke("probe", { ip: u.hostname, port: +u.port || 80, timeoutMs: 3000 }); } catch (e) {}
    if (!tabs.includes(t)) return;
    if (r.state !== "open") { showError(t, r.state); return; }
    if (nt) {
      try {
        const b = body.getBoundingClientRect();
        await window.__TAURI__.core.invoke("tab_open", { id: t.id, url: t.url, x: b.left, y: b.top, w: b.width, h: b.height });
        if (!tabs.includes(t)) { tinv("tab_close", { id: t.id }); return; }
        t.native = true; t.busy = false; setProg(t); applyNative();
        return;
      } catch (e) { /* no real web view possible: show it inside the page below */ }
    }
    // Some apps (login pages mostly) forbid being shown inside another page. Ask first, so the person gets a way
    // in instead of the browser's own error page.
    try {
      const pk = await window.__TAURI__.core.invoke("peek", { ip: u.hostname, port: +u.port || (u.protocol === "https:" ? 443 : 80), timeoutMs: 3000 });
      if (!tabs.includes(t)) return;
      if (pk && pk.noframe) { showNoFrame(t); return; }
    } catch (e) {}
    const f = document.createElement("iframe");
    f.setAttribute("allow", "fullscreen; clipboard-read; clipboard-write; autoplay");
    f.onload = () => { t.busy = false; setProg(t); };
    f.src = t.url;
    t.pane.appendChild(f); t.frame = f;
    setTimeout(() => { if (t.busy) { t.busy = false; setProg(t); } }, 20000);
  }

  function select(t){
    cur = t; showInfo(t); pingCur();
    tv.style.setProperty("--tc", t.color);
    tabs.forEach(x => { const on = x === t; x.chip.classList.toggle("on", on); x.chip.setAttribute("aria-selected", String(on)); x.pane.hidden = !on; });
    if (!t.loaded) loadTab(t);
    setProg(t);
    applyNative();
    t.chip.scrollIntoView({ inline: "nearest", block: "nearest" });
  }

  function persist(){
    try { save("ps5tabs", JSON.stringify(tabs.map(t => ({ url: t.url, label: t.label })))); } catch (e) {}
    try { if (window.__desktopTabs && window.__desktopTabs.onChange) window.__desktopTabs.onChange(); } catch (e) {}
  }
  function closeTab(t){
    const i = tabs.indexOf(t);
    if (i < 0) return;
    tabs.splice(i, 1);
    t.chip.remove(); t.pane.remove();
    if (t.native) tinv("tab_close", { id: t.id });
    persist();
    if (!tabs.length) { cur = null; minimize(); return; }
    if (cur === t) select(tabs[Math.min(i, tabs.length - 1)]);
  }

  function closeAll(){
    tabs.splice(0).forEach(t => { t.chip.remove(); t.pane.remove(); if (t.native) tinv("tab_close", { id: t.id }); });
    persist(); cur = null; minimize();
  }

  function makeTab(url, label){
    const ci = counter % COLORS.length;
    const t = { id: "t" + counter, url, label, color: COLORS[counter++ % COLORS.length], loaded: false, failed: false, busy: false, frame: null };
    const chip = document.createElement("div");
    chip.className = "tv-tab"; chip.tabIndex = 0; chip.setAttribute("role", "tab"); chip.title = label;
    chip.style.setProperty("--tc", t.color);
    chip.innerHTML = '<span class="bdg">' + SYMBDG[ci] + '</span><span class="nm"></span><button class="x" type="button" aria-label="Close tab">\u00D7</button>';
    chip.querySelector(".nm").textContent = label;
    chip.onclick = e => { if (!e.target.closest(".x")) select(t); };
    chip.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(t); } };
    chip.querySelector(".x").onclick = e => { e.stopPropagation(); closeTab(t); };
    const pane = document.createElement("div");
    pane.className = "tv-pane"; pane.hidden = true;
    tabsEl.appendChild(chip); body.appendChild(pane);
    t.chip = chip; t.pane = pane;
    tabs.push(t);
    return t;
  }

  window.__desktopTabs = {
    onChange: null,
    list(){ return tabs.map(t => ({ url: t.url, label: t.label, color: t.color })); },
    show(i){ const t = tabs[i]; if (t) { showView(); select(t); } },
    close(i){ const t = tabs[i]; if (t) closeTab(t); },
    closeAll(){ closeAll(); },
    open(json){
      let arr; try { arr = JSON.parse(json); } catch (e) { return; }
      let first = null;
      for (const it of arr) {
        let u; try { u = new URL(it.url); } catch (e) { continue; }
        // Same rule as the scanner: only http(s) pages on private home-network addresses.
        if (!/^https?:$/.test(u.protocol) || !isPriv(u.hostname)) continue;
        let t = tabs.find(x => norm(x.url) === norm(u.href));   // no duplicates: switch to the open tab
        if (!t && tabs.length < MAX) t = makeTab(u.href, String(it.label || u.host).slice(0, 40));
        if (t && !first) first = t;
      }
      if (!first) return;
      persist();
      showView(); select(first);
    }
  };
  // Tabs that were open last time come back (not loaded until you open them).
  try {
    JSON.parse(load("ps5tabs", "[]")).forEach(it => {
      try {
        const u = new URL(it.url);
        if (/^https?:$/.test(u.protocol) && isPriv(u.hostname) && tabs.length < MAX) makeTab(u.href, String(it.label || u.host).slice(0, 40));
      } catch (e) {}
    });
    if (tabs.length) { cur = tabs[0]; updatePill(); }
  } catch (e) {}
  document.addEventListener("keydown", e => {
    if (tv.hidden || !cur) return;
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (mod && k === "w") { e.preventDefault(); closeTab(cur); }
    else if (e.ctrlKey && e.key === "Tab") { e.preventDefault(); const i = tabs.indexOf(cur); select(tabs[(i + (e.shiftKey ? tabs.length - 1 : 1)) % tabs.length]); }
    else if (e.key === "F5" || (mod && k === "r")) { e.preventDefault(); $("tvReload").click(); }
  });

  $("tvReload").onclick = () => {
    const t = cur; if (!t) return;
    if (t.native) { if (t.h) { t.h.pend = "reload"; clearTimeout(t.h.tm); t.h.tm = setTimeout(() => { t.h.pend = null; }, 4000); } tinv("tab_nav", { id: t.id, action: "reload" }); return; }
    if (t.failed || !t.frame) loadTab(t);
    else { t.busy = true; setProg(t); t.frame.src = t.url; }
  };
  $("tvMin").onclick = minimize;
  // How fast the open app answers right now: a quick connection check every few seconds while the tabs show.
  function paintMs(t){
    const el = $("tvAddr").querySelector(".ms");
    if (!el || !t) return;
    const off = t.ms === -1;
    el.classList.toggle("off", off);
    if (t.ms == null) { if (!el.textContent) el.textContent = "\u2026"; return; }   // no check yet: keep what is showing instead of blinking
    el.textContent = off ? "not answering" : (tv.classList.contains("tv-side") ? "live \u00B7 " + t.ms + " ms" : t.ms + " ms");
  }
  async function pingCur(){
    const t = cur;
    if (!t || tv.hidden || document.visibilityState === "hidden" || t.failed) return;
    let u; try { u = new URL(t.url); } catch (e) { return; }
    try {
      const r = await window.__TAURI__.core.invoke("probe", { ip: u.hostname, port: +u.port || (u.protocol === "https:" ? 443 : 80), timeoutMs: 2000 });
      t.ms = r.state === "open" ? r.ms : -1;
    } catch (e) { return; }
    if (t === cur) paintMs(t);
  }
  setInterval(pingCur, 8000);
  function showInfo(t){
    const ad = $("tvAddr");
    if (!t) { ad.textContent = ""; return; }
    let host = ""; try { host = new URL(t.url).host; } catch (e) {}
    if (!ad.querySelector(".ms")) ad.innerHTML = '<svg class="lk" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><b></b><span></span><i class="tv-chip">home network</i><i class="tv-chip ms"></i>';
    paintMs(t);
    ad.querySelector("b").textContent = t.label;
    ad.querySelector("span").textContent = host;
  }
  const menu = $("tvMenu");
  // A real web view floats above the page, so it steps aside while the menu is open.
  new MutationObserver(() => { menuOpen = !menu.hidden; applyNative(); }).observe(menu, { attributes: true, attributeFilter: ["hidden"] });
  $("tvBack").onclick = () => navGo("back");
  $("tvFwd").onclick = () => navGo("forward");
  $("tvMenuBtn").onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; };
  document.addEventListener("click", () => { menu.hidden = true; });
  $("tvCloseTab").onclick = () => { if (cur) closeTab(cur); };
  $("tvCloseBtn").onclick = () => { if (cur) closeTab(cur); };
  // Tabs along the top (default) or down the side; the side layout needs a wide window.
  const tvLayout = $("tvLayout");
  const LAYOUT_ICON = {
    side: '<svg %s><rect x="4" y="5" width="16" height="14" rx="3"/><path d="M10 5v14"/></svg>',
    top: '<svg %s><rect x="4" y="5" width="16" height="14" rx="3"/><path d="M4 10h16"/></svg>'
  };
  function applyTvSide(){
    const wide = window.innerWidth >= 800;
    tv.classList.toggle("tv-side", wide && !!SET.tvside);
    paintMs(cur);
    tvLayout.hidden = !wide;
    const to = SET.tvside ? "top" : "side";
    tvLayout.innerHTML = LAYOUT_ICON[to].replace(/%s/g, 'width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"') + "<span>" + (to === "side" ? "Tabs on the side" : "Tabs on the top") + "</span>";
  }
  tvLayout.onclick = () => {
    // the message card in the middle glides from where it was to where it lands, instead of jumping
    const card = tv.querySelector(".tv-card"), from = card && card.getBoundingClientRect();
    SET.tvside = !SET.tvside; saveSet(); applyTvSide();
    if (card && card.offsetParent) {
      const to = card.getBoundingClientRect(), dx = from.left - to.left, dy = from.top - to.top;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        card.style.transition = "none"; card.style.transform = "translate(" + dx + "px," + dy + "px)";
        void card.offsetWidth;
        card.style.transition = "transform .32s cubic-bezier(.4,0,.2,1)"; card.style.transform = "";
        setTimeout(() => { card.style.transition = ""; card.style.transform = ""; }, 380);
      }
    }
    requestAnimationFrame(() => requestAnimationFrame(applyNative));
  };

  // Themed hover labels: the title attribute moves to data-tip so the system tooltip never shows.
  (function(){
    const tip = document.createElement("div"); tip.id = "tvTip"; document.body.appendChild(tip);
    let host = null, timer = 0;
    const hide = () => { clearTimeout(timer); tip.classList.remove("on"); host = null; if (tipOver) { tipOver = false; applyNative(); } };
    const fine = matchMedia("(hover:hover) and (pointer:fine)");
    document.addEventListener("mouseover", e => {
      if (!fine.matches) return;
      const el = e.target.closest && e.target.closest("[title],[data-tip]");
      if (!el || el === host) return;
      if (el.hasAttribute("title")) { el.dataset.tip = el.getAttribute("title"); el.removeAttribute("title"); }
      const text = el.dataset.tip; if (!text) return;
      hide(); host = el;
      timer = setTimeout(() => {
        tip.textContent = text;
        const r = el.getBoundingClientRect(), side = !tv.hidden && tv.classList.contains("tv-side") && r.left < 90;
        tip.style.left = "0px"; tip.style.top = "0px";
        const w = tip.offsetWidth, h = tip.offsetHeight;
        let x, y;
        if (side) { x = r.right + 12; y = r.top + (r.height - h) / 2; }
        else { x = r.left + (r.width - w) / 2; y = r.bottom + 10; }
        x = Math.max(8, Math.min(window.innerWidth - w - 8, x));
        y = Math.max(8, Math.min(window.innerHeight - h - 8, y));
        tip.style.left = x + "px"; tip.style.top = y + "px";
        tip.classList.add("on");
        // a real web view floats above everything, so step it aside while a label would sit behind it
        if (nt && !tv.hidden) { const b = body.getBoundingClientRect(); tipOver = x < b.right && x + w > b.left && y < b.bottom && y + h > b.top; applyNative(); }
      }, 350);
    });
    document.addEventListener("mouseout", e => { if (host && !host.contains(e.relatedTarget)) hide(); });
    document.addEventListener("mousedown", hide);
    document.addEventListener("scroll", hide, true);
  })();
  window.addEventListener("resize", applyTvSide);
  applyTvSide();
  $("tvHome2").onclick = minimize;
  $("tvCopy").onclick = () => {
    if (!cur) return;
    copyText(cur.url).then(ok => { const b = $("tvCopy"), k = b.innerHTML; b.textContent = ok ? "\u2713" : "!"; setTimeout(() => { b.innerHTML = k; }, 1000); });
  };
  $("tvExt").onclick = () => { if (cur) { try { window.__TAURI__.core.invoke("open_external", { url: cur.url }); } catch (e) {} } };
  $("tvClose").onclick = closeAll;
  pill.onclick = () => { if (!tabs.length) return; showView(); select(cur || tabs[0]); };
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !tv.hidden) minimize(); });
})();

