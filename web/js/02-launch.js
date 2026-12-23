// ---- open one app in a tab (used by pinned-app shortcuts and the "it's running now" bar) ----
const nameForPort = port => { const f = parsePorts(portsEl.value).find(x => x.port === port); return f ? f.name : "Port " + port; };
function openAppPort(port, name){
  const c = activeConn(); if (!c) return false;
  bumpUse(port);
  const url = appUrl(c.ip, port);
  if (NATIVE_TABS) Android.openTabs(JSON.stringify([{ url, label: name || nameForPort(port) }])); else window.open(url, "_blank", "noopener");
  return true;
}

// ---- Android: your first pinned apps appear when you press and hold the app icon ----
let lastShortcuts = "";
function syncShortcuts(){
  if (!NATIVE || typeof Android.setShortcuts !== "function") return;
  const names = {}; parsePorts(portsEl.value).forEach(p => names[p.port] = p.name);
  const json = JSON.stringify([...pins].filter(p => names[p]).slice(0, 4).map(p => ({ port: p, label: names[p] })));
  if (json === lastShortcuts) return;
  lastShortcuts = json;
  try { Android.setShortcuts(json); } catch (e) {}
}
// A shortcut was tapped: open that app on the selected console.
window.__openPort = port => { if (!openAppPort(+port)) toast("Add your console first", 2600); return true; };
window.addEventListener("load", () => {
  setTimeout(syncShortcuts, 800);
  try { const p = NATIVE && typeof Android.pendingOpen === "function" ? Android.pendingOpen() : 0; if (p) setTimeout(() => window.__openPort(p), 900); } catch (e) {}
});

// ---- "Tell me when it starts": watch an app that is not running yet (Show all apps) ----
const BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>';
const watches = new Map();   // port -> app name, for the console in watchIp
let watchIp = "", watchTimer = 0, watchSince = 0, watchHide = 0;
const WATCH_MAX = 30 * 60 * 1000;
function syncBells(){
  document.querySelectorAll("#list .bell").forEach(b => {
    const on = watches.has(+b.dataset.port);
    b.setAttribute("aria-pressed", String(on));
    b.title = on ? "Watching. Tap to stop" : "Tell me when it starts";
    b.setAttribute("aria-label", b.title);
  });
}
function toggleWatch(port, name){
  const ip = ipEl.value.trim();
  if (!validIp(ip)) return;
  if (watchIp !== ip) { watches.clear(); watchIp = ip; }
  if (watches.has(port)) { watches.delete(port); toast("Stopped watching " + name, 1800); }
  else { watches.set(port, name); watchSince = Date.now(); toast("I’ll tell you when " + name + " starts. Keep this screen open.", 3400); }
  syncBells(); scheduleWatch();
}
function scheduleWatch(){ clearTimeout(watchTimer); if (watches.size) watchTimer = setTimeout(watchTick, 5000); }
function announceStarted(port, name, ip){
  liveState[ip + ":" + port] = "open"; paintLive();
  $("watchText").textContent = "“" + name + "” is running now.";
  $("watchGo").onclick = () => { $("watchBar").hidden = true; if (!openAppPort(port, name)) toast("Add your console first", 2600); };
  $("watchBar").hidden = false;
  clearTimeout(watchHide); watchHide = setTimeout(() => { $("watchBar").hidden = true; }, 25000);
}
$("watchX").onclick = () => { clearTimeout(watchHide); $("watchBar").hidden = true; };
async function watchTick(){
  if (!watches.size) return;
  const ip = ipEl.value.trim();
  if (ip !== watchIp) { watches.clear(); syncBells(); return; }   // another console was picked
  if (Date.now() - watchSince > WATCH_MAX) { watches.clear(); syncBells(); toast("Stopped watching after 30 minutes", 3200); return; }
  if (document.visibilityState === "visible" && !scanBusy) {
    for (const [port, name] of [...watches]) {
      let r; try { r = await probe(ip, port); } catch (e) { r = { state: "closed" }; }
      if (ip !== watchIp || !watches.has(port)) continue;
      if (r.state === "open" || r.state === "odd") { watches.delete(port); announceStarted(port, name, ip); }
    }
    syncBells();
  }
  scheduleWatch();
}

// ---- Android 17 and later ask before an app may talk to other devices on the home network ----
function netPermOk(){ try { return !(NATIVE && typeof Android.localNetworkOk === "function") || !!Android.localNetworkOk(); } catch (e) { return true; } }
window.__netPerm = () => { const c = activeConn(); if (c) checkConn(c, true); };
(function(){
  if (!NATIVE || typeof Android.requestLocalNetwork !== "function") return;
  const t = setInterval(async () => {
    if (!document.body.classList.contains("ready")) return;   // wait for the start-up animation
    clearInterval(t);
    if (netPermOk() || load("ps5netasked", "") === "1") return;
    save("ps5netasked", "1");
    if (await askConfirm("Allow local network access?", "Android 17 and later ask before an app can talk to other devices on your Wi-Fi. This app needs it to find your PS5 and its apps. Tap Continue, then choose Allow.", "Continue", "Not now", true)) Android.requestLocalNetwork();
  }, 600);
})();
const STAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9L3.5 9.7l5.9-.8z"/></svg>';
const COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/></svg>';
function copyText(t){
  const fallback = () => {
    const ta = document.createElement("textarea");
    ta.value = t; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
    ta.remove(); return ok;
  };
  try {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t).then(() => true, () => fallback());
  } catch (e) {}
  return Promise.resolve(fallback());
}
function render(found, ip){
  lastFound = found; lastIp = ip;
  const list = $("list");
  const q = ($("tileFilter").value || "").trim().toLowerCase();
  // remember what is ticked, including tiles the filter is hiding
  const checked = new Set(hiddenPicked);
  list.querySelectorAll("input[type=checkbox]").forEach(b => { if (b.checked) checked.add(b.dataset.url); else checked.delete(b.dataset.url); });
  list.innerHTML = "";
  const unkAll = unkVisible(ip), ignN = unkIp === ip ? unk.length - unkAll.length : 0;
  const unkWeb = unkAll.filter(u => u.web !== false), unkOther = unkAll.filter(u => u.web === false);
  $("tilebar").hidden = !found.length && !unkAll.length;
  const order = sortApps(found, ip);
  const match = f => !q || f.name.toLowerCase().includes(q) || String(f.port).includes(q);
  const pinnedAll = SET.pinfirst ? sortApps([...pins].map(p => order.find(f => f.port === p)).filter(Boolean), ip) : [];
  const pinnedVis = pinnedAll.filter(match);
  const restVis = order.filter(f => !pinnedAll.includes(f)).filter(match);
  const vis = pinnedVis.concat(restVis);
  const group = text => { const g = document.createElement("li"); g.className = "grp"; g.innerHTML = "<span></span>"; g.firstChild.textContent = text; list.appendChild(g); };
  const visUrls = new Set(vis.map(f => appUrl(ip, f.port)));
  hiddenPicked.clear();
  checked.forEach(u => { if (!visUrls.has(u)) hiddenPicked.add(u); });
  const uMatch = u => !q || String(u.port).includes(q) || (u.title || "unknown app").toLowerCase().includes(q);
  const unkVis = unkWeb.filter(uMatch), otherVis = showOther ? unkOther.filter(uMatch) : [];
  if (!vis.length && !unkVis.length && !otherVis.length && !(unkOther.length && !showOther)) {
    const li = document.createElement("li");
    li.className = "empty"; li.textContent = "No apps match \u201C" + $("tileFilter").value.trim() + "\u201D.";
    list.appendChild(li);
    return;
  }
  vis.forEach((f, idx) => {
    if (pinnedVis.length && idx === 0) group("Pinned apps");
    if (pinnedVis.length && idx === pinnedVis.length && restVis.length) group(lastMode === "all" ? "All apps" : "Other apps");
    const url = appUrl(ip, f.port);
    const sym = SYMBOLS[f.port % SYMBOLS.length];   // an app keeps its colour whatever else is on the list
    const pinned = pins.has(f.port);
    const li = document.createElement("li");
    li.innerHTML = `<label class="tile" style="--c:${sym.c}">
        <input type="checkbox">
        <span class="tick">${TICK}</span>
        <button type="button" class="pin" aria-pressed="${pinned}">${STAR}</button>
        <span class="glyph">${sym.svg}</span>
        <span class="name"></span><span class="port"></span>
        <div class="foot"><a class="open" target="_blank" rel="noopener">Open</a>
        <button type="button" class="cpy" aria-label="Copy link">${COPY}</button><span class="live" role="img"></span></div>
      </label>`;
    const tile = li.querySelector(".tile");
    if (shown.has(f.port)) tile.classList.add("seen");
    shown.add(f.port);
    li.querySelector("input").dataset.url = url;
    li.querySelector("input").checked = checked.has(url);
    const portEl = li.querySelector(".port");
    portEl.textContent = "Port " + f.port;
    if (f.state === "open" || f.state === "odd") {
      const b = document.createElement("span");
      b.className = "badge" + (f.state === "odd" ? " odd" : "");
      b.textContent = f.state === "odd" ? "odd reply" : f.ms + " ms";
      b.title = f.state === "odd" ? "Something answered, but not with a normal web page" : "Answered in " + f.ms + " ms";
      portEl.appendChild(b);
    }
    li.querySelector(".name").textContent = f.name;
    li.querySelector(".name").title = f.name;
    const pin = li.querySelector(".pin");
    pin.dataset.port = f.port;
    pin.setAttribute("aria-label", (pinned ? "Unpin " : "Pin ") + f.name);
    pin.title = pinned ? "Unpin" : "Pin to the top";
    li.querySelector(".cpy").dataset.url = url;
    if (lastMode === "all") {   // Show all apps: a bell on each tile to be told when that app starts
      const bl = document.createElement("button"); bl.type = "button"; bl.className = "bell"; bl.innerHTML = BELL;
      bl.dataset.port = f.port; bl.dataset.name = f.name;
      li.querySelector(".foot .cpy").after(bl);
    }
    li.querySelector(".live").dataset.k = ip + ":" + f.port;
    if (f.state) liveState[ip + ":" + f.port] = "open";
    li.querySelector("a").href = url;
    list.appendChild(li);
  });
  const unkTile = (u, other) => {
    const sym = SYMBOLS[u.port % SYMBOLS.length];
    const li = document.createElement("li");
    li.innerHTML = `<div class="tile unk" style="--c:${sym.c}">
      <button type="button" class="unkx" aria-label="Hide port ${u.port}" title="Hide this port">${XICON}</button>
      <span class="glyph">${sym.svg}</span>
      <span class="name"></span><span class="port"></span>
      <div class="foot"><a class="open" target="_blank" rel="noopener">Preview</a><button type="button" class="unkadd">Add</button></div>
    </div>`;
    const tile = li.querySelector(".tile");
    if (shown.has("u" + u.port)) tile.classList.add("seen");
    shown.add("u" + u.port);
    const nameEl = li.querySelector(".name");
    nameEl.textContent = u.title || (other ? "Not a web page" : "Unknown app"); nameEl.title = nameEl.textContent;
    const portEl = li.querySelector(".port");
    portEl.textContent = "Port " + u.port;
    const b = document.createElement("span"); b.className = "badge"; b.textContent = u.ms + " ms"; b.title = "Answered in " + u.ms + " ms"; portEl.appendChild(b);
    if (u.https) { const hb = document.createElement("span"); hb.className = "badge"; hb.textContent = "https"; hb.title = "Answers over a secure (https) connection"; portEl.appendChild(hb); }
    ["unkx", "unkadd"].forEach(c => { li.querySelector("." + c).dataset.port = u.port; });
    li.querySelector(".unkadd").setAttribute("aria-label", "Name and add the app on port " + u.port);
    const a = li.querySelector("a");
    a.href = unkUrl(ip, u); a.dataset.port = u.port;
    a.setAttribute("aria-label", "Preview the app on port " + u.port);
    list.appendChild(li);
  };
  const moreBtn = (id, text) => {
    const li = document.createElement("li"); li.className = "unkmore";
    li.innerHTML = '<button type="button" class="ghost"></button>'; li.firstChild.id = id; li.firstChild.textContent = text;
    list.appendChild(li);
  };
  if (unkVis.length) { group("New apps found"); unkVis.forEach(u => unkTile(u, false)); }
  if (otherVis.length) { group("Other open ports"); otherVis.forEach(u => unkTile(u, true)); }
  if (unkOther.length) moreBtn("unkToggleOther", showOther ? "Hide " + unkOther.length + " other open " + (unkOther.length === 1 ? "port" : "ports") : "Show " + unkOther.length + " other open " + (unkOther.length === 1 ? "port" : "ports") + " (not web pages)");
  if (ignN) moreBtn("unkShowHidden", "Show " + ignN + " hidden " + (ignN === 1 ? "port" : "ports"));
  paintLive();
  syncOpenBtns();
}
const XICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
// The address a preview opens: http, or https when the tile's https chip is on (a saved https choice for the port counts too).
function unkUrl(ip, u){ const o = getOpts()[u.port] || {}; return `${u.https || o.https ? "https" : "http"}://${ip}:${u.port}${o.path || "/"}`; }
function syncOpenBtns(){
  const any = $("list").querySelector("input:checked") !== null;
  [$("openApp"), $("openSel")].forEach(b => { b.disabled = !any; b.classList.toggle("ghost", !any); });
}
$("list").addEventListener("change", syncOpenBtns);
$("selAll").addEventListener("click", () => setTimeout(syncOpenBtns, 0));
$("selNone").addEventListener("click", () => setTimeout(syncOpenBtns, 0));
$("list").addEventListener("click", e => {
  const pin = e.target.closest(".pin");
  if (pin) {
    e.preventDefault(); e.stopPropagation();
    const port = +pin.dataset.port;
    if (pins.has(port)) pins.delete(port); else pins.add(port);
    savePins(); render(lastFound, lastIp);
    return;
  }
  const bell = e.target.closest(".bell");
  if (bell) { e.preventDefault(); e.stopPropagation(); toggleWatch(+bell.dataset.port, bell.dataset.name); return; }
  const cp = e.target.closest(".cpy");
  if (cp) {
    e.preventDefault(); e.stopPropagation();
    copyText(cp.dataset.url).then(ok => {
      const keep = cp.innerHTML;
      cp.classList.add("txt"); cp.textContent = ok ? "Copied" : "Couldn\u2019t copy";
      setTimeout(() => { cp.classList.remove("txt"); cp.innerHTML = keep; }, 1200);
    });
  }
});
$("list").addEventListener("click", async e => {
  const x = e.target.closest(".unkx"), add = e.target.closest(".unkadd"), more = e.target.closest("#unkShowHidden"), other = e.target.closest("#unkToggleOther");
  if (!x && !add && !more && !other) return;
  e.preventDefault(); e.stopPropagation();
  const ip = lastIp;
  if (other) { showOther = !showOther; render(lastFound, ip); return; }
  if (more) { setIgnored(ip, new Set()); render(lastFound, ip); return; }
  const port = +(x || add).dataset.port;
  if (x) { const set = ignoredFor(ip); set.add(port); setIgnored(ip, set); render(lastFound, ip); return; }
  const hitU = unk.find(u => u.port === port);
  const name = await askName("Name this app", `It answers on port ${port} at ${ip}. Preview it first if you are not sure what it is. It will be added to your list.`, "App name", "Add", hitU && hitU.title || "");
  if (!name) return;
  portsEl.value = putApp(portsEl.value, port, name);
  save("ps5ports2", portsEl.value);
  const hit = unk.find(u => u.port === port);
  if (hit && hit.https) { const o = getOpts()[port] || {}; setAppOpt(port, { path: o.path || "", https: true }); }   // it sent us to https
  unk = unk.filter(u => u.port !== port);
  lastFound = lastFound.concat([{ port, name: parsePorts(portsEl.value).find(p => p.port === port).name, state: "open", ms: hit ? hit.ms : 0 }]).sort(byName);
  if (!$("manageForm").hidden) renderManage();
  $("actions").hidden = false; $("popupHint").hidden = false;
  render(lastFound, ip);
  $("status").textContent = `Added ${name} on port ${port}.`;
});
$("tileFilter").addEventListener("input", () => render(lastFound, lastIp));

function setState(cls){ $("statusline").className = "statusline " + cls; }

$("scan").onclick = async () => {
  stopWake();
  lastMode = "scan";
  closePanels(false);
  const ip = ipEl.value.trim();
  const ports = parsePorts(portsEl.value);
  const status = $("status"), bar = $("bar"), fill = bar.querySelector("i");
  $("results").hidden = false;
  $("statusline").hidden = false;
  $("list").innerHTML = "";
  $("actions").hidden = true;
  $("popupHint").hidden = true;
  $("blocked").hidden = true;
  $("diagText").textContent = "";
  resetTiles();
  setState("");

  if (!validIp(ip)) {
    showNotice(ipNotice(ip));
    return;
  }
  if (!ports.length) {
    showNotice(noPortsNotice());
    return;
  }
  save("ps5ip", ip); save("ps5ports2", portsEl.value); resultsIp = ip;

  scanBusy = true; scanAbort = false; syncIpButtons(); hideWake();
  // No browsing or editing the list while a scan is running (syncIpButtons greys the buttons out).
  $("manageForm").hidden = true;
  bar.classList.add("on");
  setState("scanning");
  const found = [], log = [];
  let done = 0, next = 0;
  status.textContent = `Scanning ${ports.length} ports on ${ip}…`;

  async function worker(){
    while (next < ports.length && !scanAbort) {
      const p = ports[next++];
      const res = await probe(ip, p.port);
      log.push({ ...p, ...res });
      if (res.state === "open" || res.state === "odd") {
        found.push({ ...p, state: res.state, ms: res.ms }); found.sort(byName);
        render(found, ip); sfx.found();
        $("actions").hidden = false; $("popupHint").hidden = false;
      }
      done++;
      fill.style.width = (done / ports.length * 100) + "%";
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, ports.length) }, worker));

  if (scanAbort) {   // stopped during the first part: keep what was found so far
    bar.classList.remove("on"); fill.style.width = "0"; scanBusy = false; syncIpButtons();
    setState("");
    if (!found.length) showHome();
    status.textContent = found.length ? `Scan aborted. ${found.length} web ${found.length === 1 ? "interface" : "interfaces"} found before it stopped.` : "";
    return;
  }
  log.sort((a, b) => a.port - b.port);
  // One row per port in four columns, so a long app name wraps under itself instead of under the port number.
  // The spaces and line ends are real text, so Copy still gives the plain list.
  const dt = $("diagText"); dt.textContent = "";
  for (const x of log) {
    const row = document.createElement("div"); row.className = "lr";
    [String(x.port), x.state, x.ms + " ms", x.name].forEach((v, i) => {
      if (i) row.appendChild(document.createTextNode(" "));
      const c = document.createElement("span"); c.textContent = v; if (i === 1) c.className = "st-" + x.state; row.appendChild(c);
    });
    row.appendChild(document.createTextNode("\n")); dt.appendChild(row);
  }
  window.__lastScan = { n: found.length, ip, at: new Date(), st: (activeConn() || {}).state }; renderSide();   // a scan that finds nothing still counts as the last scan
  for (const x of log) liveState[ip + ":" + x.port] = (x.state === "open" || x.state === "odd") ? "open" : "closed";
  window.dispatchEvent(new Event("ps5live"));
  const noApps = () => {
    setState("");
    status.textContent = "";
    const c = activeConn(), live = !!c && c.state === "online";
    const why = live
      ? "Your PS5 is connected, but none of the apps on your list are running right now. Either no web apps are running on the console, or the ones that are aren\u2019t on your list. You can add them in Manage apps."
      : explainEmpty(log, ip);
    // Two different situations: the console is connected but no apps answered, or the console itself isn't reachable.
    const st = c && c.state;
    showNotice(live
      ? { title: "No apps found", chip: ip, dot: "online", why, tip: "Start a web app on your console, then scan again.",
          btn: "Scan again", onBtn: () => $("scan").click(), btn2: "Manage apps", onBtn2: () => $("manageToggle").click() }
      : { title: st === "standby" ? "Your PS5 is in rest mode" : st === "offline" ? "Can\u2019t reach your PS5" : "Couldn\u2019t reach your console",
          chip: ip, dot: st === "standby" || st === "offline" ? st : "", why,
          tip: st === "standby" || st === "offline" ? "" : (/Show all apps/.test(why) ? "" : "You can still tap Show all apps to open them without scanning."),
          btn: "Scan again", onBtn: () => $("scan").click() });
  };
  const finish = () => { bar.classList.remove("on"); fill.style.width = "0"; scanBusy = false; syncIpButtons(); };
  const foundText = extra => `Found ${found.length} web ${found.length === 1 ? "interface" : "interfaces"} on ${ip}${extra || ""}.`;
  // Discover unknown apps (Android and Windows apps only): look for open ports that aren't on the list.
  const wantDisc = NATIVE && SET.discover !== "off" && (activeConn() || {}).state === "online";
  if (!wantDisc) finish();
  if (found.length) {
    setState("good"); celebrate(); sfx.done();
    window.__lastScan = { n: found.length, ip, at: new Date(), st: (activeConn() || {}).state }; renderSide(); status.textContent = foundText();
  } else if (!wantDisc) { noApps(); }
  if (!wantDisc) return;

  const myRun = ++discRun;
  unk = []; unkIp = ip;
  const todo = [80], [lo, hi] = SET.discover === "all" ? [1024, 65535] : [1024, 10999], listed = new Set(ports.map(x => x.port));
  for (let n = lo; n <= hi; n++) todo.push(n);
  const queue = todo.filter(n => !listed.has(n));
  const wait = Math.min(TIMEOUT_MS, SET.speed === "slow" ? 1500 : 800);
  let seen = 0, at = 0;
  $("discStop").hidden = false; $("statusline").hidden = false;
  if (!found.length) setState("scanning");
  const say = () => { status.textContent = `Looking for other apps\u2026 ${seen.toLocaleString()} of ${queue.length.toLocaleString()} ports checked`; fill.style.width = (seen / queue.length * 100) + "%"; };
  say();
  // An open port: is it a web page? what is it called? (null from nativePeek = this build can't tell)
  const addOpen = async (port, ms) => {
    const pk = await nativePeek(ip, port);
    if (myRun !== discRun) return;
    unk.push({ port, ms, web: pk ? pk.web : undefined, title: pk && pk.title || "", https: !!(pk && pk.web && pk.https) });
    unk.sort((x, y) => x.port - y.port); render(found, ip);
    if (!pk || pk.web) sfx.found();
  };
  if (CAN_SWEEP()) {
    // Whole batches at once: a console that ignores most closed ports costs one short wait per batch, not per port.
    const batch = window.__DESKTOP ? 500 : 400, sweepWait = SET.speed === "slow" ? 1000 : SET.speed === "fast" ? 300 : 450;
    while (at < queue.length && myRun === discRun) {
      const part = queue.slice(at, at + batch);
      const hits = await nativeSweep(ip, part, sweepWait);
      if (myRun !== discRun) break;
      at += part.length; seen += part.length;
      for (const h of hits) { if (myRun !== discRun) break; await addOpen(h[0], h[1]); }
      say();
    }
  } else {
    async function sweep(){
      while (at < queue.length && myRun === discRun) {
        const n = queue[at++];
        let r; try { r = await probe(ip, n, wait); } catch (e) { r = { state: "closed", ms: 0 }; }
        if (myRun !== discRun) return;
        seen++;
        if (r.state === "open") await addOpen(n, r.ms);
        if (seen % 40 === 0) say();
      }
    }
    await Promise.all(Array.from({ length: window.__DESKTOP ? 400 : 24 }, sweep));
  }
  $("discStop").hidden = true;
  if (myRun !== discRun && !$("results").hidden && unkIp !== ip) return;   // a newer scan took over
  const stopped = at < queue.length;
  finish();
  const mine = unkVisible(ip).filter(u => u.web !== false).length;
  if (unk.length) {   // added as its own block: rewriting the text would flatten the columns above it
    const more = document.createElement("div"); more.className = "lx";
    more.textContent = `\n\nOther open ports (not on your list): ${unk.map(u => u.port + " (" + u.ms + " ms" + (u.web === false ? ", not a web page" : u.title ? ", " + u.title : "") + ")").join(", ")}`;
    $("diagText").appendChild(more);
  }
  const others = unkVisible(ip).length - mine;
  if (!found.length && !mine && !others) { noApps(); return; }
  if (!found.length && mine) { setState("good"); celebrate(); sfx.done(); }
  status.textContent = (found.length || mine ? foundText(mine ? ` and ${mine} unknown ${mine === 1 ? "app" : "apps"}` : "") : `No web apps found on ${ip}.`)
    + (others ? ` ${others} other open ${others === 1 ? "port" : "ports"} didn\u2019t answer like a web page.` : "")
    + (stopped ? " The search was stopped early." : "");
};

let lastMode = "";
let scanBusy = false, scanAbort = false;
let resultsIp = "";   // the IP the boxes on screen were built for

const SYMS = '<div class="sym">'
  + '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4L21 20H3Z" stroke="#5fd0a5"/></svg>'
  + '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke-width="2.2"><circle cx="12" cy="12" r="8" stroke="#ff5c6c"/></svg>'
  + '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round"><path d="M5 5L19 19M19 5L5 19" stroke="#6ea4ff"/></svg>'
  + '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linejoin="round"><rect x="5" y="5" width="14" height="14" rx="1.5" stroke="#f08ac7"/></svg></div>';

function noPortsNotice(){
  return { title: "Nothing to scan", why: "Your app list is empty. Add an app, or reset to the defaults, in Manage apps.",
    btn: "Manage apps", onBtn: () => $("manageToggle").click() };
}
function ipNotice(ip){
  return ip
    ? { title: "That doesn\u2019t look like an IP address", chip: ip.slice(0, 40),
        why: "An IPv4 address has four numbers from 0 to 255, separated by dots, like 192.168.1.50.",
        btn: "Open connection manager", onBtn: () => openConnManager() }
    : { title: "Add your console", chip: "e.g. 192.168.1.50",
        why: "Add your PS5 in the connection manager by typing its IP address, or let the app find it. The IP is also on the console under Settings \u203A Network \u203A Connection Status.",
        btn: "Open connection manager", onBtn: () => openConnManager(), kind: "noip" };
}

// o: { title, chip?, dot?, why, tip?, guide?: [[label, text]], btn?, onBtn?, btn2?, onBtn2?, kind?, state? }
// A few facts under the home card, so the middle of the page isn't just a button list: how many apps are on the list,
// how many are pinned, which app is used most, and quick links back to the apps used most recently.
function homeInfo(){
  const c = activeConn(); if (!c) return null;
  const rows = appRows(), names = {}; rows.forEach(r => { names[r.port] = r.name; });
  const used = getUsed();
  const recent = Object.keys(used).filter(p => names[p] !== undefined).sort((x, y) => used[y].t - used[x].t).slice(0, 4);
  const box = document.createElement("div"); box.className = "hinfo";
  const stats = document.createElement("div"); stats.className = "hstats";
  const stat = (num, label) => { const d = document.createElement("div"); d.className = "hs"; const n = document.createElement("b"); n.textContent = num; const l = document.createElement("span"); l.textContent = label; d.append(n, l); stats.appendChild(d); };
  stat(String(rows.length), rows.length === 1 ? "App on your list" : "Apps on your list");
  stat(String(pins.size), "Pinned");
  const topP = Object.keys(used).filter(p => names[p] !== undefined).sort((x, y) => (used[y].n - used[x].n) || (used[y].t - used[x].t))[0];
  if (topP !== undefined) stat(names[topP], "Most used \u00B7 " + used[topP].n + (used[topP].n === 1 ? " time" : " times"));
  else stats.style.gridTemplateColumns = "repeat(2,minmax(0,1fr))";
  box.appendChild(stats);
  if (recent.length) {
    const h = document.createElement("div"); h.className = "hlbl"; h.textContent = "Pick up where you left off"; box.appendChild(h);
    const row = document.createElement("div"); row.className = "hrecent";
    recent.forEach(p => {
      const sym = SYMBOLS[p % SYMBOLS.length], b = document.createElement("button");
      b.type = "button"; b.className = "hchip"; b.style.setProperty("--c", sym.c); b.disabled = c.state !== "online";
      const ic = document.createElement("span"); ic.className = "hic"; ic.innerHTML = sym.svg;
      b.append(ic, names[p]);
      b.onclick = () => { bumpUse(+p); const url = appUrl(c.ip, +p); if (NATIVE_TABS) Android.openTabs(JSON.stringify([{ url, label: names[p] }])); else window.open(url, "_blank", "noopener"); };
      row.appendChild(b);
    });
    box.appendChild(row);
  }
  return box;
}
function showNotice(o){
  $("statusline").hidden = true;
  $("tilebar").hidden = true;
  const li = document.createElement("li");
  li.className = "empty";
  li.dataset.kind = o.kind || "";
  li.dataset.state = o.state || "";
  li.setAttribute("role", "status");
  li.innerHTML = '<div class="notice">' + SYMS + '<h2></h2>' + (o.chip ? '<div class="where"></div>' : '')
    + '<p class="why"></p>' + (o.tip ? '<p class="tip"></p>' : '')
    + (o.guide ? '<div class="guide"></div>' : '')
    + ((o.btn || o.btn2) ? '<div class="btnrow"></div>' : '') + '</div>';
  li.querySelector("h2").textContent = o.title;
  if (o.chip) {
    const w = li.querySelector(".where");
    if (o.dot) { const d = document.createElement("span"); d.className = "cdot " + o.dot; w.appendChild(d); }
    w.appendChild(document.createTextNode(o.chip));
  }
  li.querySelector(".why").textContent = o.why;
  if (o.tip) li.querySelector(".tip").textContent = o.tip;
  if (o.guide) {
    const g = li.querySelector(".guide");
    o.guide.forEach(([label, text, target]) => {
      const row = document.createElement("div"); row.className = "g";
      const l = document.createElement("button"); l.type = "button"; l.className = "gl ghost"; l.textContent = label;
      l.dataset.target = target; l.disabled = $(target).disabled;   // same as the real button
      l.onclick = () => $(target).click();
      const t = document.createElement("span"); t.className = "gt"; t.textContent = text;
      row.appendChild(l); row.appendChild(t); g.appendChild(row);
    });
  }
  const addBtn = (text, fn, ghost) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "again" + (ghost ? " ghost" : ""); b.textContent = text; b.onclick = fn;
    li.querySelector(".btnrow").appendChild(b);
  };
  if (o.btn) addBtn(o.btn, o.onBtn, false);
  if (o.btn2) addBtn(o.btn2, o.onBtn2, true);
  if (o.kind === "home" && o.state !== "none") { const info = homeInfo(); if (info) li.querySelector(".notice").appendChild(info); }
  $("list").innerHTML = "";
  $("list").appendChild(li);
}

