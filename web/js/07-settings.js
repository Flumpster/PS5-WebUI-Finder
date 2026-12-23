// ---- settings panel ----
(function(){
  const btn = $("settingsBtn"), panel = $("settings");
  // The panel opens out from the top (height, padding and fade) and folds back the same way.
  // Everything that takes up room around it (borders, the gap below it) is animated too, so the content
  // underneath never jumps at the very end of the fold.
  let anim = null, gapAnim = null;
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const setOpen = open => {
    btn.setAttribute("aria-expanded", String(open));
    if (anim) { anim.cancel(); anim = null; }
    if (gapAnim) { gapAnim.cancel(); gapAnim = null; }
    if (still() || !panel.animate) { panel.hidden = !open; return; }
    panel.hidden = false;
    const cs = getComputedStyle(panel), host = panel.parentElement, hs = getComputedStyle(host);
    // Browsers keep a border at a whole pixel until it is exactly zero, which made the last 2px of the fold jump.
    // So during the fold the border is drawn as an outline (no layout) and its 1px is added to the padding.
    const bt = parseFloat(cs.borderTopWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0;
    const full = { height: cs.height, paddingTop: parseFloat(cs.paddingTop) + bt + "px", paddingBottom: parseFloat(cs.paddingBottom) + bb + "px",
      marginBottom: cs.marginBottom, opacity: 1 };
    const shut = { height: "0px", paddingTop: "0px", paddingBottom: "0px", marginBottom: "0px", opacity: 0 };
    const timing = { duration: open ? 320 : 260, easing: "cubic-bezier(.3,.7,.2,1)" };
    const clean = () => { panel.classList.remove("fold"); panel.style.overflow = panel.style.borderWidth = panel.style.outline = panel.style.outlineOffset = ""; };
    panel.classList.add("fold");
    panel.style.overflow = "hidden"; panel.style.borderWidth = "0";
    panel.style.outline = "1px solid var(--edge)"; panel.style.outlineOffset = "-1px";
    anim = panel.animate(open ? [shut, full] : [full, shut], timing);
    // In the two-pane layout the page is a grid: a closed panel leaves one gap between the header and the
    // content, an open one leaves two. Halving the gap while the panel is folded keeps the total the same.
    if (hs.display === "grid") {
      const g = parseFloat(hs.rowGap) || 0;
      const gaps = [{ rowGap: g + "px" }, { rowGap: g / 2 + "px" }];
      gapAnim = host.animate(open ? gaps.slice().reverse() : gaps, timing);
      gapAnim.onfinish = gapAnim.oncancel = () => { gapAnim = null; };
    }
    anim.onfinish = () => { clean(); if (!open) panel.hidden = true; anim = null; };
    anim.oncancel = clean;
  };
  btn.onclick = () => setOpen(btn.getAttribute("aria-expanded") !== "true");
  const sw = (id, key, after) => {
    const b = $(id);
    const paint = () => b.setAttribute("aria-checked", String(key === "intro" ? SET.intro === "daily" : !!SET[key]));
    paint();
    b.onclick = () => {
      if (key === "intro") SET.intro = SET.intro === "daily" ? "always" : "daily"; else SET[key] = !SET[key];
      paint(); saveSet(); if (after) after();
    };
  };
  sw("setIntro", "intro");
  sw("setAuto", "auto");
  sw("setPin", "pinfirst", () => { if (lastFound.length) render(lastFound, lastIp); });
  const pushInfo = () => { try { if (typeof Android !== "undefined" && typeof Android.setInfoBar === "function") Android.setInfoBar(!!SET.infobar); } catch (e) {} };
  sw("setInfo", "infobar", pushInfo);
  pushInfo();
  const dOpts = [...document.querySelectorAll("#setDisc button")];
  const paintDisc = () => dOpts.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === SET.discover)));
  paintDisc();
  dOpts.forEach(b => b.onclick = () => { SET.discover = b.dataset.v; saveSet(); paintDisc(); });
  if (!NATIVE) $("setDiscRow").hidden = true;   // needs the Android or Windows app's own network access
  $("discStop").onclick = () => abortScan();
  const opts = [...document.querySelectorAll("#setSpeed button")];
  const paintSpeed = () => opts.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === SET.speed)));
  paintSpeed();
  opts.forEach(b => b.onclick = () => { SET.speed = b.dataset.v; saveSet(); applySpeed(); paintSpeed(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && btn.getAttribute("aria-expanded") === "true" && $("tv").hidden) btn.click(); });
})();

// ---- scan when the app opens (waits for the console's green light) ----
if (SET.auto) {
  let tries = 0;
  const t = setInterval(() => {
    tries++;
    if (scanBusy || anyPanelOpen() || tries > 40) { clearInterval(t); return; }
    if (!$("scan").disabled) { clearInterval(t); $("scan").click(); }
  }, 400);
}

// ---- wide screens: the managers open in the right-hand pane instead of the narrow sidebar ----
(function(){
  const wide = matchMedia("(min-width:900px)");
  const place = () => {
    const host = wide.matches ? $("panelHost") : $("controlsSec");
    ["connForm", "manageForm"].forEach(id => host.appendChild($(id)));
  };
  place();
  (wide.addEventListener ? wide.addEventListener("change", place) : wide.addListener(place));
})();

// ---- sidebar: consoles, pinned apps and the last scan ----
function renderSide(){
  const ul = $("sideConsoles"); if (!ul) return;
  ul.innerHTML = "";
  if (!conns.length) { const li = document.createElement("li"); li.className = "hint"; li.textContent = "No consoles saved yet."; ul.appendChild(li); }
  conns.forEach(c => {
    const li = document.createElement("li"), b = document.createElement("button");
    b.type = "button"; b.className = "sidec" + (c.id === connSel ? " sel" : "");
    b.innerHTML = '<span class="cdot"></span><span class="t"><span></span><small></small></span>';
    setDot(b.querySelector(".cdot"), c.state);
    b.querySelector(".t span").textContent = c.name;
    b.querySelector("small").textContent = c.ip + " \u00B7 " + (STATE_TEXT[c.state] || "");
    b.onclick = () => { if (c.id !== connSel) selectConn(c.id, false); };
    b.disabled = scanBusy;
    li.appendChild(b); ul.appendChild(li);
  });
  const add = document.createElement("li"), ab = document.createElement("button");
  const mgrOpen = !$("connForm").hidden;
  ab.type = "button"; ab.className = "ghost"; ab.style.width = "100%";
  ab.textContent = mgrOpen ? "Close console manager" : "Add or edit consoles";
  ab.setAttribute("aria-pressed", String(mgrOpen));
  ab.onclick = () => $("connBar").click(); ab.disabled = scanBusy; add.appendChild(ab); ul.appendChild(add);
  const ip = ipEl.value.trim(), names = {};
  parsePorts(portsEl.value).forEach(p => names[p.port] = p.name);
  const list = [...pins].filter(p => names[p]);
  syncShortcuts();
  $("sidePinWrap").hidden = !list.length || !validIp(ip);
  if (list.length < 2 && pinEdit) { pinEdit = false; $("pinEdit").textContent = "Reorder"; $("pinEdit").setAttribute("aria-pressed", "false"); }
  $("pinEdit").hidden = list.length < 2;
  const box = $("sidePins"); box.innerHTML = "";
  const UP = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
  const DN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  list.forEach((p, i) => {
    const a = document.createElement(pinEdit ? "div" : "a"); a.className = "pinl";
    if (!pinEdit) { a.target = "_blank"; a.rel = "noopener"; a.href = appUrl(ip, p); }
    const tail = pinEdit
      ? '<span class="mv"><button type="button" class="mvb" data-d="-1" aria-label="Move up">' + UP + '</button><button type="button" class="mvb" data-d="1" aria-label="Move down">' + DN + '</button></span>'
      : '<span class="pstat"><span class="cdot"></span><b></b></span>';
    a.innerHTML = STAR + '<span class="t"><span></span><small></small></span>' + tail;
    a.querySelector(".t span").textContent = names[p]; a.querySelector("small").textContent = "Port " + p;
    const ps = a.querySelector(".pstat"); if (ps) ps.dataset.k = ip + ":" + p;
    if (pinEdit) a.querySelectorAll(".mvb").forEach(b => { const j = i + +b.dataset.d; b.disabled = j < 0 || j >= list.length; b.onclick = () => movePin(list[i], list[j]); });
    box.appendChild(a);
  });
  paintPins();
  if (list.some(p => !pinState[ip + ":" + p])) checkPins(true); else checkPins(false);
  const ls = window.__lastScan;
  $("sideStat").textContent = ls ? `${ls.n} ${ls.n === 1 ? "app" : "apps"} found on ${ls.ip} at ${ls.at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.` : "No scan yet.";
  $("sideStat").style.display = ls ? "" : "none";   // before the first scan the hint under the heading already says so
}

// ---- are the pinned apps running right now? ----
const pinState = {}, pinMiss = {};
function movePin(a, b){
  const arr = [...pins], ia = arr.indexOf(a), ib = arr.indexOf(b);
  if (ia < 0 || ib < 0) return;
  arr[ia] = b; arr[ib] = a; pins = new Set(arr); savePins();
  renderSide(); if (lastFound.length) render(lastFound, lastIp);
}
let pinAt = 0;
function paintPins(){
  document.querySelectorAll("#sidePins .pstat").forEach(el => {
    const st = pinState[el.dataset.k] || "";
    el.className = "pstat " + (st === "open" ? "act" : st === "closed" ? "off" : st);
    el.querySelector("b").textContent = st === "open" ? "Active" : st === "chk" ? "Checking" : "Not running";
  });
  window.dispatchEvent(new Event("ps5live"));
}
function checkPins(force){
  const ip = ipEl.value.trim();
  if (!validIp(ip) || scanBusy || !pins.size) return;
  if (document.visibilityState !== "visible" || !$("tv").hidden) return;
  if (!force && Date.now() - pinAt < 60000) return;
  const c = activeConn(), ports = [...pins];
  if (!c || (NATIVE && c.state !== "online")) { ports.forEach(p => pinState[ip + ":" + p] = "closed"); paintPins(); return; }
  pinAt = Date.now();
  ports.forEach(p => { if (!pinState[ip + ":" + p]) pinState[ip + ":" + p] = "chk"; });
  paintPins();
  ports.forEach(async p => {
    let r; try { r = await probe(ip, p); } catch (e) { r = { state: "closed" }; }
    const k = ip + ":" + p, up = r.state === "open" || r.state === "odd";
    if (up) { pinMiss[k] = 0; pinState[k] = "open"; }
    else { pinMiss[k] = (pinMiss[k] || 0) + 1; if (pinState[k] !== "open" || pinMiss[k] >= 2) pinState[k] = "closed"; }
    paintPins();
  });
}
const _renderBar = renderBar;
renderBar = function(){ _renderBar(); renderSide(); };
const _render = render;
render = function(f, ip){ _render(f, ip); renderSide(); };
renderBar();

// ---- collapsible sidebar sections (remembered) ----
(function(){
  let st = {}; try { st = JSON.parse(load("ps5sec", "{}")); } catch (e) {}
  document.querySelectorAll("#side .sec, #rail .sec").forEach(sec => {
    const k = sec.dataset.k, b = sec.querySelector(".sechead");
    const set = open => { sec.classList.toggle("closed", !open); b.setAttribute("aria-expanded", String(open)); };
    set(st[k] !== false);
    b.onclick = () => { const open = sec.classList.contains("closed"); set(open); st[k] = open; save("ps5sec", JSON.stringify(st)); };
  });
})();

// ---- sort, usage, reorder, button labels ----
(function(){
  const sb = $("sortBtn"), sm = $("sortMenu");
  const CHECK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const paintSort = () => {
    $("sortVal").textContent = (SORTS.find(x => x[0] === SET.sort) || SORTS[0])[1];
    sm.innerHTML = "";
    SORTS.forEach(([v, t]) => {
      const b = document.createElement("button");
      b.type = "button"; b.setAttribute("role", "option"); b.setAttribute("aria-selected", String(v === SET.sort));
      b.innerHTML = "<span></span>" + (v === SET.sort ? CHECK : "");
      b.firstChild.textContent = t;
      b.onclick = () => { SET.sort = v; saveSet(); sm.hidden = true; sb.setAttribute("aria-expanded", "false"); paintSort(); if (lastFound.length) render(lastFound, lastIp); };
      sm.appendChild(b);
    });
  };
  paintSort();
  // Tile view or row view: only a class on the list, so nothing has to be drawn again.
  const GRID_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2"/></svg>';
  const ROWS_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M9.5 6.5H20M9.5 12H20M9.5 17.5H20"/><circle cx="4.8" cy="6.5" r=".6"/><circle cx="4.8" cy="12" r=".6"/><circle cx="4.8" cy="17.5" r=".6"/></svg>';
  const paintView = () => {
    const rows = SET.view === "rows", vb = $("viewBtn");
    $("list").classList.toggle("rows", rows);
    vb.innerHTML = rows ? GRID_ICON : ROWS_ICON;   // the button shows the view you would switch to
    const t = rows ? "Switch to tile view" : "Switch to row view";
    vb.title = t; vb.setAttribute("aria-label", t);
  };
  $("viewBtn").onclick = () => { SET.view = SET.view === "rows" ? "tiles" : "rows"; saveSet(); paintView(); };
  paintView();
  // Manage apps has its own sort and view, saved separately from the results.
  const MSORTS = SORTS.filter(x => x[0] !== "active");
  const msb = $("msortBtn"), msm = $("msortMenu");
  const closeMSort = () => { msm.hidden = true; msb.setAttribute("aria-expanded", "false"); };
  const paintMSort = () => {
    $("msortVal").textContent = (MSORTS.find(x => x[0] === SET.msort) || MSORTS[0])[1];
    msm.innerHTML = "";
    MSORTS.forEach(([v, t]) => {
      const b = document.createElement("button");
      b.type = "button"; b.setAttribute("role", "option"); b.setAttribute("aria-selected", String(v === SET.msort));
      b.innerHTML = "<span></span>" + (v === SET.msort ? CHECK : "");
      b.firstChild.textContent = t;
      b.onclick = () => { SET.msort = v; saveSet(); closeMSort(); paintMSort(); renderManage(); };
      msm.appendChild(b);
    });
  };
  paintMSort();
  msb.onclick = e => { e.stopPropagation(); msm.hidden = !msm.hidden; msb.setAttribute("aria-expanded", String(!msm.hidden)); };
  document.addEventListener("click", closeMSort);
  const paintMView = () => {
    const rows = SET.mview === "rows", vb = $("mviewBtn");
    $("manageList").classList.toggle("rows", rows);
    vb.innerHTML = rows ? GRID_ICON : ROWS_ICON;
    const t = rows ? "Switch to tile view" : "Switch to row view";
    vb.title = t; vb.setAttribute("aria-label", t);
  };
  $("mviewBtn").onclick = () => { SET.mview = SET.mview === "rows" ? "tiles" : "rows"; saveSet(); paintMView(); };
  paintMView();
  sb.onclick = e => { e.stopPropagation(); sm.hidden = !sm.hidden; sb.setAttribute("aria-expanded", String(!sm.hidden)); };
  document.addEventListener("click", () => { sm.hidden = true; sb.setAttribute("aria-expanded", "false"); });
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("a.open, a.pinl");
    if (a) { try { bumpUse(+new URL(a.href).port); } catch (x) {} }
  }, true);
  $("openSel").addEventListener("click", () => {
    $("list").querySelectorAll("input:checked").forEach(b => { try { bumpUse(+new URL(b.dataset.url).port); } catch (x) {} });
  });
  $("pinEdit").onclick = () => { pinEdit = !pinEdit; $("pinEdit").textContent = pinEdit ? "Done" : "Reorder"; $("pinEdit").setAttribute("aria-pressed", String(pinEdit)); renderSide(); };
  const syncMgr = () => { $("manageToggle").textContent = $("manageForm").hidden ? "Manage apps" : "Close manager"; renderSide(); };
  new MutationObserver(syncMgr).observe($("manageForm"), { attributes: true, attributeFilter: ["hidden"] });
  new MutationObserver(() => renderSide()).observe($("connForm"), { attributes: true, attributeFilter: ["hidden"] });
  syncMgr();
})();

// ---- settings: one-file backup and restore ----
function saveTextFile(name, text){
  if (window.Android && typeof Android.saveFile === "function") {
    return new Promise(resolve => {
      window.__saveDone = resolve;
      try { Promise.resolve(Android.saveFile(name, text)).then(v => { if (v !== undefined && v !== null) resolve(v); }, () => resolve("")); }
      catch (e) { resolve(""); }
    });
  }
  try {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return Promise.resolve("your downloads");
  } catch (e) { return Promise.resolve(""); }
}
// One confirm dialog for the whole page: askConfirm(title, text, actionLabel, cancelLabel) resolves true or false.
function askConfirm(title, text, okLabel, noLabel, primary){
  return new Promise(resolve => {
    const box = $("dlg"), ok = $("dlgOk"), no = $("dlgNo");
    $("dlgTitle").textContent = title; $("dlgText").textContent = text; ok.textContent = okLabel; no.textContent = noLabel || "Cancel"; ok.classList.toggle("pri", !!primary); box.hidden = false; no.focus();
    const done = v => { box.hidden = true; ok.classList.remove("pri"); box.onclick = null; ok.onclick = no.onclick = null; removeEventListener("keydown", key, true); resolve(v); };
    const key = e => { if (e.key === "Escape") { e.preventDefault(); done(false); } };
    addEventListener("keydown", key, true);
    ok.onclick = () => done(true); no.onclick = () => done(false);
    box.onclick = e => { if (e.target === box) done(false); };
  });
}
// Like askConfirm, but with a name box. Resolves the trimmed text, or "" if cancelled.
function askName(title, text, placeholder, okLabel, initial){
  return new Promise(resolve => {
    const box = $("dlg"), ok = $("dlgOk"), no = $("dlgNo"), inp = $("dlgIn");
    $("dlgTitle").textContent = title; $("dlgText").textContent = text; ok.textContent = okLabel; no.textContent = "Cancel";
    const clean = () => inp.value.trim().replace(/\s*\/\s*/g, " - ").replace(/\s+/g, " ");
    inp.hidden = false; inp.value = initial || ""; inp.placeholder = placeholder; box.classList.add("named"); ok.classList.add("pri"); ok.disabled = !clean(); box.hidden = false; inp.focus(); inp.select();
    const done = v => { box.hidden = true; inp.hidden = true; box.classList.remove("named"); ok.classList.remove("pri"); ok.disabled = false; box.onclick = null; ok.onclick = no.onclick = inp.oninput = inp.onkeydown = null; removeEventListener("keydown", key, true); resolve(v); };
    const key = e => { if (e.key === "Escape") { e.preventDefault(); done(""); } };
    addEventListener("keydown", key, true);
    inp.oninput = () => { ok.disabled = !clean(); };
    inp.onkeydown = e => { if (e.key === "Enter" && clean()) { e.preventDefault(); done(clean()); } };
    ok.onclick = () => { if (clean()) done(clean()); }; no.onclick = () => done("");
    box.onclick = e => { if (e.target === box) done(""); };
  });
}
(function(){
  const msg = t => { $("backupMsg").textContent = t; };
  const SKIP = ["ps5introday", "ps5migrated", "ps5netasked"];
  $("backupBtn").onclick = () => {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("ps5") && !SKIP.includes(k)) data[k] = localStorage.getItem(k);
    }
    const text = JSON.stringify({ app: "PS5 Web UI Finder", kind: "backup", version: 1, saved: new Date().toISOString(), data }, null, 2);
    saveTextFile("PS5WebUI-settings.json", text).then(where => {
      msg(where === "cancelled" ? "Backup cancelled." : where ? "Backed up to " + where + "." : "Couldn\u2019t save the file.");
      if (where !== "cancelled") toast(where ? "Saved " + (/\.json$/i.test(where) ? where : "settings to " + where) : "Couldn\u2019t save the file", 2600);
    });
  };
  $("restoreBtn").onclick = () => $("restoreFile").click();
  $("restoreFile").onchange = async e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    let txt = ""; try { txt = await f.text(); } catch (err) {}
    let o; try { o = JSON.parse(txt); } catch (err) { o = null; }
    if (o && o.app === "PS5 Web UI Finder" && o.kind !== "backup" && Array.isArray(o.apps)) {   // an app list picked here: import it instead
      if (!await askConfirm("That\u2019s an app list", "Import it as your app list? (Your consoles and settings stay as they are.)", "Import", "Cancel")) { msg("Cancelled."); return; }
      importAppText(txt); msg("App list imported."); return;
    }
    if (!o || o.app !== "PS5 Web UI Finder" || o.kind !== "backup" || !o.data || typeof o.data !== "object") { msg("That isn\u2019t a backup made by this app."); toast("That isn\u2019t a backup made by this app", 2600); return; }
    if (!await askConfirm("Restore this backup?", "Your consoles, pins, apps and settings will be replaced.", "Replace", "Cancel")) { msg("Restore cancelled."); return; }
    const old = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith("ps5") && !SKIP.includes(k)) old.push(k); }
    old.forEach(k => localStorage.removeItem(k));
    Object.keys(o.data).forEach(k => { if (k.startsWith("ps5") && typeof o.data[k] === "string") localStorage.setItem(k, o.data[k]); });
    msg("Restored. Reloading\u2026"); toast("Settings restored", 1500);
    setTimeout(() => location.reload(), 1300);
  };
})();

// ---- finder shortcut: press / to jump to the filter box ----
document.addEventListener("keydown", e => {
  if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || "")) return;
  if ($("tv") && !$("tv").hidden) return;
  if ($("tilebar").hidden) return;
  e.preventDefault(); $("tileFilter").focus();
});
