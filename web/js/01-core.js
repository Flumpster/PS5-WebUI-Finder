const DEFAULT_PORTS = [
  "6969 ELF Arsenal",
  "5905 BFpilot / FileManager / FileExplorer",
  "8084 Payload Manager",
  "8080 PS5 Save / WebSrv",
  "5910 PS5 Game Compressor",
  "8082 Garlic Save Manager",
  "8081 App Dumper",
  "8888 Web File Manager / ZFTPD / ZHTTP",
  "7777 PS5 Console (JunLeB)",
  "10101 Shadow Mount Plus",
  "17382 PS5 Suite",
  "9180 PS5 Upload Minion",
  "6970 Pegasus DL",
  "9999 CheatRunner / PBS / PS5 Library",
  "6971 APR Emu Updater",
  "9091 Transmission for PS5",
  "9092 Transmission settings",
  "2878 Breeze",
  "8095 AnyPad / Dump Forge / OmniPad",
  "8585 PS5 Overlay (KUS)",
  "7231 Glint",
  "9100 PS5 Exporter",
  "34177 Jobee's Lair",
  "8998 PrefBar",
  "8833 Disk Space Analyzer",
  "8097 Kraken Mount",
  "9023 Kylin Core",
  "7070 ProsperoMgr",
  "8770 PS4Mount",
  "8060 FPS60",
  "8844 PS5 PKG Manager",
  "9040 BFplayer",
  "8910 Haul",
  "6767 HearBridge",
  "8099 PS5 Control Hub",
  "9095 PS5 TabShifter",
  "7979 LPZ FrameGen",
  "9923 FileDen"
].join("\n");

const $ = id => document.getElementById(id);
const ipEl = $("ip"), portsEl = $("ports");
// Windows desktop app (Tauri): give the page the same native bridge the Android app provides.
(() => {
  const T = window.__TAURI__;
  if (window.Android || !T || !T.core) return;
  const invoke = T.core.invoke;
  window.__DESKTOP = true;
  window.Android = {
    probe(id, ip, port, timeoutMs){
      invoke("probe", { ip, port, timeoutMs })
        .then(r => window.__probeDone(id, r.state, r.ms))
        .catch(() => window.__probeDone(id, "closed", 0));
    },
    openUrl(url){ invoke("open_external", { url }).catch(() => {}); },
    openUrls(json){ try { JSON.parse(json).slice(0, 40).forEach(u => invoke("open_external", { url: u }).catch(() => {})); } catch (e) {} },
    openTabs(json){ if (window.__desktopTabs) window.__desktopTabs.open(json); },
    setTheme(t){ try { window.__TAURI__.core.invoke("set_window_theme", { dark: t !== "light" }); } catch (e) {} },
    setInfoBar(on){ document.body.classList.toggle("noinfo", !on); },
    appVersion(){ return invoke("app_version").then(v => String(v || ""), () => ""); },
    updateStart(url, sums){ return invoke("update_start", { url, sumsUrl: sums || null }); },
    updateStatus(){ return invoke("update_status").then(r => JSON.stringify(r)); },
    updateCancel(){ invoke("update_cancel").catch(() => {}); },
    updateKind(){ return invoke("update_kind").then(v => String(v || ""), () => ""); },
    updateInstall(){ return invoke("update_install").then(() => "started", e => String(e) === "manual" ? "manual" : "error:" + e); },
    saveFile(name, text){ return invoke("save_text", { name, contents: text }).then(p => p, () => ""); },
    discover(){
      invoke("discover")
        .then(r => window.__discoverDone && window.__discoverDone(JSON.stringify(r)))
        .catch(() => window.__discoverDone && window.__discoverDone(JSON.stringify({ ok: false, error: "The search didn\u2019t work." })));
    },
    sweep(id, ip, portsJson, timeoutMs){
      let ports = []; try { ports = JSON.parse(portsJson); } catch (e) {}
      invoke("sweep", { ip, ports, timeoutMs })
        .then(r => window.__sweepDone && window.__sweepDone(id, JSON.stringify(r)))
        .catch(() => window.__sweepDone && window.__sweepDone(id, "[]"));
    },
    peek(id, ip, port, timeoutMs){
      invoke("peek", { ip, port, timeoutMs })
        .then(r => window.__peekDone && window.__peekDone(id, JSON.stringify(r)))
        .catch(() => window.__peekDone && window.__peekDone(id, "{}"));
    },
    pingConsole(id, ip){
      invoke("ping_console", { ip })
        .then(s => window.__pingDone && window.__pingDone(id, s))
        .catch(() => window.__pingDone && window.__pingDone(id, "offline"));
    }
  };
})();

// Inside the Android / Windows apps, scanning uses real sockets through a native bridge.
const NATIVE = !!window.Android;
if (NATIVE) document.body.classList.add("native");
// Newer builds of the Android app can show pages in full-screen tabs inside the app.
const NATIVE_TABS = NATIVE && typeof Android.openTabs === "function";
if (NATIVE_TABS) { $("openApp").hidden = false; $("openSel").innerHTML = '<span class="lg">Open in </span>browser'; $("openSel").setAttribute("aria-label", "Open in browser"); }
const SET = (() => {
  const d = { intro: "always", auto: false, pinfirst: true, infobar: true, sort: "name", speed: "normal", discover: "off", view: "tiles", mview: "tiles", msort: "name", rail: true, tvside: false };
  try { return Object.assign(d, JSON.parse(load("ps5set", "{}"))); } catch (e) { return d; }
})();
if (!["off", "common", "all"].includes(SET.discover)) SET.discover = "off";
if (!["tiles", "rows"].includes(SET.view)) SET.view = "tiles";
if (!["tiles", "rows"].includes(SET.mview)) SET.mview = "tiles";
const saveSet = () => save("ps5set", JSON.stringify(SET));
let TIMEOUT_MS, CONCURRENCY;
function applySpeed(){
  // The Windows app can check far more ports at once than Android, and needs to: Windows can take about two
  // seconds to find out that a port is closed, so a long wait per port is only fast if many run side by side.
  const v = window.__DESKTOP
    ? { fast: [1200, 128], normal: [2500, 96], slow: [5000, 48] }[SET.speed] || [2500, 96]
    : { fast: NATIVE ? [1200, 16] : [3000, 6], normal: NATIVE ? [2500, 10] : [6000, 4], slow: NATIVE ? [5000, 6] : [10000, 3] }[SET.speed] || (NATIVE ? [2500, 10] : [6000, 4]);
  TIMEOUT_MS = v[0]; CONCURRENCY = v[1];
}
applySpeed();
const pending = {};
window.__probeDone = (id, state, ms) => { const f = pending[id]; if (f) { delete pending[id]; f({ state, ms }); } };
function nativeProbe(ip, port, ms){
  return new Promise(res => {
    const id = ip + ":" + port + ":" + Math.random().toString(36).slice(2);
    pending[id] = res;
    Android.probe(id, ip, port, ms || TIMEOUT_MS);
  });
}

// Checks a batch of ports at once: resolves the open ones as [[port, ms], ...] (null where the app can't).
const pendingSweep = {};
window.__sweepDone = (id, json) => { const f = pendingSweep[id]; if (!f) return; delete pendingSweep[id]; let o = []; try { o = JSON.parse(json); } catch (e) {} f(Array.isArray(o) ? o : []); };
const CAN_SWEEP = () => NATIVE && typeof Android.sweep === "function";
function nativeSweep(ip, ports, ms){
  return new Promise(res => {
    const id = ip + ":sweep:" + Math.random().toString(36).slice(2);
    pendingSweep[id] = res;
    Android.sweep(id, ip, JSON.stringify(ports), ms);
    setTimeout(() => { if (pendingSweep[id]) { delete pendingSweep[id]; res([]); } }, ms + 6000);
  });
}
// Asks an open port for its home page: { web, title, https }, or null where the app can't (older builds).
const pendingPeek = {};
window.__peekDone = (id, json) => { const f = pendingPeek[id]; if (!f) return; delete pendingPeek[id]; let o = null; try { o = JSON.parse(json); } catch (e) {} f(o && typeof o.web === "boolean" ? o : null); };
function nativePeek(ip, port){
  return new Promise(res => {
    if (!NATIVE || typeof Android.peek !== "function") { res(null); return; }
    const id = ip + ":" + port + ":" + Math.random().toString(36).slice(2);
    pendingPeek[id] = res;
    Android.peek(id, ip, port, Math.max(TIMEOUT_MS, 1500));
    setTimeout(() => { if (pendingPeek[id]) { delete pendingPeek[id]; res(null); } }, 8000);
  });
}

const SYMBOLS = [
  { c:"var(--tri)", svg:'<svg viewBox="0 0 24 24" fill="none" stroke="var(--tri)" stroke-width="2.4" stroke-linejoin="round"><path d="M12 3.5 21 19.5H3z"/></svg>' },
  { c:"var(--cir)", svg:'<svg viewBox="0 0 24 24" fill="none" stroke="var(--cir)" stroke-width="2.4"><circle cx="12" cy="12" r="8.5"/></svg>' },
  { c:"var(--cro)", svg:'<svg viewBox="0 0 24 24" fill="none" stroke="var(--cro)" stroke-width="2.4" stroke-linecap="round"><path d="M4 4l16 16M20 4 4 20"/></svg>' },
  { c:"var(--squ)", svg:'<svg viewBox="0 0 24 24" fill="none" stroke="var(--squ)" stroke-width="2.4" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17"/></svg>' }
];
const TICK = '<svg viewBox="0 0 24 24" fill="none" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

function load(k, d){ try { return localStorage.getItem(k) ?? d } catch(e){ return d } }
function save(k, v){ try { localStorage.setItem(k, v) } catch(e){} }

ipEl.value = "";   // set from the selected connection below
// Apps whose name ends in "(fallback port)" were dropped from the list; clean them out of older saved lists too.
function stripFallback(text){
  return text.split("\n").map(line => {
    const m = line.trim().match(/^(\d{1,5})\s*(.*)$/);
    if (!m || !m[2].trim()) return line;
    const names = m[2].split(" / ").map(x => x.trim()).filter(x => x && !/\(fallback port\)/i.test(x));
    return names.length ? m[1] + " " + names.join(" / ") : null;
  }).filter(l => l !== null && l.trim()).join("\n");
}
// Add one app to a list text (joins an existing port line, skips duplicates).
function putApp(text, port, name){
  const lines = text.split("\n").filter(l => l.trim());
  const at = lines.findIndex(l => { const m = l.trim().match(/^(\d{1,5})(\s|$)/); return m && +m[1] === port; });
  if (at < 0) { lines.push(port + " " + name); return lines.join("\n"); }
  const names = lines[at].trim().replace(/^\d{1,5}\s*/, "").split(" / ").map(x => x.trim()).filter(Boolean);
  if (!names.some(n => n.toLowerCase() === name.toLowerCase())) names.push(name);
  lines[at] = port + " " + names.join(" / ");
  return lines.join("\n");
}
// One-off update of older saved lists: renamed apps, ShadowMountPlus on its new port, newly added apps.
const LIST_VERSION = 10;
function migrateList(text, from){
  if (from < 8) {   // Davinci Core was dropped from the list
    text = text.split("\n").map(line => {
      const m = line.trim().match(/^(\d{1,5})\s*(.*)$/);
      if (!m || !m[2].trim()) return line;
      const names = m[2].split(" / ").map(x => x.trim()).filter(x => x && x.toLowerCase() !== "davinci core");
      return names.length ? m[1] + " " + names.join(" / ") : null;
    }).filter(l => l !== null && l.trim()).join("\n");
  }
  const RENAME = { "shadowmountplus": "Shadow Mount Plus", "ps5save": "PS5 Save", "jobee'slair": "Jobee's Lair", "omnipad ps5": "OmniPad", "ps5 web file manager": "Web File Manager",
    "bs5filemanager": "FileManager", "ps5-file-explorer": "FileExplorer", "payload manager (pldmgr)": "Payload Manager",
    "ps5-exporter (metrics)": "PS5 Exporter", "ps5upload minion": "PS5 Upload Minion", "prefbar": "PrefBar" };
  let smp = false;
  const lines = text.split("\n").map(line => {
    const m = line.trim().match(/^(\d{1,5})\s*(.*)$/);
    if (!m || !m[2].trim()) return line;
    const names = [];
    m[2].split(" / ").map(x => x.trim()).filter(Boolean).forEach(n => {
      const key = n.toLowerCase();
      if (key === "smplus gui" || key === "smplusgui") smp = true;   // the old name moves to its new port
      else names.push(RENAME[key] || n);
    });
    return names.length ? m[1] + " " + names.join(" / ") : null;
  }).filter(l => l !== null && l.trim());
  let out = lines.join("\n");
  if (smp) out = putApp(out, 10101, "Shadow Mount Plus");
  if (from < 10) {   // apps added in version 10
    out = putApp(out, 9923, "FileDen");
  }
  if (from < 9) {   // apps added in version 9
    out = putApp(out, 7979, "LPZ FrameGen");
  }
  if (from < 7) {   // apps added in version 7
    [[9040, "BFplayer"], [8910, "Haul"], [6767, "HearBridge"], [8099, "PS5 Control Hub"], [9095, "PS5 TabShifter"]]
      .forEach(([port, name]) => { out = putApp(out, port, name); });
  }
  if (from < 5) {   // apps added in version 5
    [[8097, "Kraken Mount"], [9023, "Kylin Core"], [7070, "ProsperoMgr"], [8770, "PS4Mount"], [8060, "FPS60"], [8844, "PS5 PKG Manager"]]
      .forEach(([port, name]) => { out = putApp(out, port, name); });
  }
  if (from < 3) {   // apps added in version 3: only added once, so deleting one later sticks
    [[8998, "PrefBar"], [8833, "Disk Space Analyzer"], [8095, "Dump Forge"], [9999, "CheatRunner"], [8888, "ZFTPD"], [8080, "PS5 Save"]]
      .forEach(([port, name]) => { out = putApp(out, port, name); });
  }
  return out;
}
{
  let list = stripFallback(load("ps5ports2", DEFAULT_PORTS));
  const from = +load("ps5listver", "0");
  if (from < LIST_VERSION) { list = migrateList(list, from); save("ps5listver", String(LIST_VERSION)); }
  portsEl.value = list;
  save("ps5ports2", portsEl.value);
}

function parsePorts(text){
  const out = [], seen = new Set();
  for (const line of text.split("\n")) {
    const m = line.trim().match(/^(\d{1,5})\s*(.*)$/);
    if (!m) continue;
    const port = +m[1];
    if (port < 1 || port > 65535 || seen.has(port)) continue;
    seen.add(port);
    // Apps sharing a port are listed alphabetically, so the tile sorts by its first name.
    const names = [...new Set(m[2].split(" / ").map(x => x.trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true }));
    out.push({ port, name: names.join(" / ") || "Web service" });
  }
  return out;
}

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true }) || a.port - b.port;

function validIp(s){
  const p = s.split(".");
  return p.length === 4 && p.every(x => /^\d{1,3}$/.test(x) && +x <= 255);
}

// Returns { state, ms }. open = server answered; odd = connection made but the reply
// wasn't normal HTTP (common with homebrew servers); closed = refused instantly; timeout = no reply.
async function probe(ip, port, ms){
  if (NATIVE) return nativeProbe(ip, port, ms);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  const t0 = performance.now();
  try {
    // no-cors: the response can't be read, but a resolved fetch means something answered.
    await fetch(`http://${ip}:${port}/`, { mode: "no-cors", cache: "no-store", signal: ctl.signal });
    return { state: "open", ms: Math.round(performance.now() - t0) };
  } catch (e) {
    const ms = Math.round(performance.now() - t0);
    if (ctl.signal.aborted) return { state: "timeout", ms };
    return { state: ms >= 150 ? "odd" : "closed", ms };
  } finally {
    clearTimeout(timer);
  }
}

function explainEmpty(log, ip){
  // What the scan saw, then the most likely reason. The console's own status (when known) decides the reason first.
  const n = log.length, closed = log.filter(x => x.state === "closed").length, timeouts = log.filter(x => x.state === "timeout").length;
  const parts = []; if (closed) parts.push(closed === n ? "all refused" : closed + " refused"); if (timeouts) parts.push(timeouts === n ? "all timed out" : timeouts + " timed out");
  const saw = n ? `Couldn\u2019t connect to ${ip}${parts.length ? ": " + parts.join(", ") : ""} (${n} ${n === 1 ? "port" : "ports"} tried). ` : "";
  const c = activeConn(), st = c && c.state;
  if (!netPermOk()) return "Android is blocking this app from reaching devices on your home network. Allow Local network access for this app in Android settings, then scan again.";
  if (st === "standby") return "It isn\u2019t answering while it sleeps. Wake it up, then scan again.";
  if (st === "offline") return `Nothing is answering on ${ip}. Check the PS5 is switched on, on the same ${window.__DESKTOP || !NATIVE ? "network" : "Wi-Fi"} as this device, and that the IP is right.`;
  if (NATIVE) return saw + `Nothing answered on ${ip}. Check the IP, that the console is on and the apps are running, and that this device is on the same ${window.__DESKTOP ? "network" : "Wi-Fi. If Android asks for local network access, allow it"}.`;
  if (location.protocol === "content:")
    return "This page was opened through a file manager (content://), and Android browsers block those pages from reaching other devices. Tap Show all apps to open them without scanning.";
  if (location.protocol === "https:")
    return "This page is open over https, so the browser blocks requests to your console's plain-http address. Save the file and open it from your device's file manager, not from an app or web preview.";
  if (log.every(x => x.state === "closed" && x.ms < 80))
    return saw + "A browser can\u2019t tell why, but the usual reasons are that it is blocking local-network access for this page (check its site permissions), or the IP is wrong.";
  if (timeouts)
    return saw + "Nothing answered, so the console is probably off, asleep or on another network. See Scan details.";
  return saw + "Check that the console is on, a payload is running, and this device is on the same network.";
}

const shown = new Set();
const APPOPTS_KEY = "ps5appopts";
const getOpts = () => { try { return JSON.parse(load(APPOPTS_KEY, "{}")); } catch (e) { return {}; } };
function setAppOpt(port, o){
  const all = getOpts();
  let path = ((o && o.path) || "").trim().replace(/[^A-Za-z0-9\/._~%?=&#-]/g, "");
  if (path && !path.startsWith("/")) path = "/" + path;
  if (!o || (!path && !o.https)) delete all[port]; else all[port] = { path, https: !!o.https };
  save(APPOPTS_KEY, JSON.stringify(all));
}
function appUrl(ip, port){ const o = getOpts()[port] || {}; return `${o.https ? "https" : "http"}://${ip}:${port}${o.path || "/"}`; }
const USED_KEY = "ps5used";
const getUsed = () => { try { return JSON.parse(load(USED_KEY, "{}")); } catch (e) { return {}; } };
function bumpUse(port){ const u = getUsed(), e = u[port] || { n: 0, t: 0 }; e.n++; e.t = Date.now(); u[port] = e; save(USED_KEY, JSON.stringify(u)); }
const SORTS = [["name", "A to Z"], ["namez", "Z to A"], ["port", "Port number"], ["used", "Most used"], ["recent", "Recently opened"], ["active", "Active first"]];
if (![ "name", "namez", "port", "used", "recent" ].includes(SET.msort)) SET.msort = "name";
if (!SORTS.some(x => x[0] === SET.sort)) SET.sort = "name";   // a saved "Fastest reply" choice falls back to A to Z
function sortApps(arr, ip, key){
  const used = getUsed(), nm = (a, b) => byName(a, b), act = f => liveState[ip + ":" + f.port] === "open" ? 1 : 0;
  const cmp = {
    name: nm, namez: (a, b) => nm(b, a), port: (a, b) => a.port - b.port,
    used: (a, b) => ((used[b.port] ? used[b.port].n : 0) - (used[a.port] ? used[a.port].n : 0)) || nm(a, b),
    recent: (a, b) => ((used[b.port] ? used[b.port].t : 0) - (used[a.port] ? used[a.port].t : 0)) || nm(a, b),
    active: (a, b) => (act(b) - act(a)) || nm(a, b)
  }[key || SET.sort] || nm;
  return arr.slice().sort(cmp);
}
let pinEdit = false;
const liveState = {};   // "ip:port" -> "open" | "closed" | "chk"
let liveRun = 0;
function paintLive(){
  document.querySelectorAll("#list .live").forEach(el => {
    const st = liveState[el.dataset.k] || "";
    el.className = "live " + (st === "open" ? "act" : st === "chk" ? "chk" : st ? "off" : "");
    const t = st === "open" ? "Active" : st === "chk" ? "Checking" : st ? "Not running" : "";
    el.title = t; el.setAttribute("aria-label", t);
    const bl = el.closest(".tile") && el.closest(".tile").querySelector(".bell");
    if (bl) bl.hidden = st === "open";
  });
  syncBells();
  window.dispatchEvent(new Event("ps5live"));
}
// Show all apps: check every listed app in the background and light its dot.
// quiet = a background refresh: the dots keep their colour until the new answer arrives (no "Checking" flicker).
let liveAt = 0;
function checkAllTiles(list, ip, quiet){
  const run = ++liveRun, c = activeConn();
  liveAt = Date.now();
  if (!c || (NATIVE && c.state !== "online")) { list.forEach(f => liveState[ip + ":" + f.port] = "closed"); paintLive(); return; }
  if (!quiet) { list.forEach(f => { liveState[ip + ":" + f.port] = "chk"; }); paintLive(); }
  const queue = list.slice();
  const worker = async () => {
    while (queue.length && run === liveRun) {
      const f = queue.shift(); let r;
      try { r = await probe(ip, f.port); } catch (e) { r = { state: "closed" }; }
      if (run !== liveRun) return;
      liveState[ip + ":" + f.port] = (r.state === "open" || r.state === "odd") ? "open" : "closed";
      paintLive();
    }
  };
  for (let i = 0; i < CONCURRENCY; i++) worker();
}
// Show all apps keeps its dots current: a quiet re-check every 45 seconds while that list is on screen. It waits while
// the app is hidden, the tabbed browser is open or a scan is running, and it never re-sorts or moves the tiles.
function refreshLiveDots(){
  if (!allShown() || document.visibilityState !== "visible" || scanBusy || !$("tv").hidden) return;
  const ip = resultsIp;
  if (!validIp(ip) || ip !== ipEl.value.trim()) return;
  checkAllTiles(parsePorts(portsEl.value), ip, true);
}
setInterval(refreshLiveDots, 45000);
const hiddenPicked = new Set();   // ticked tiles that the filter is hiding right now
// A short message at the bottom that goes away by itself.
let toastTimer = 0;
function toast(text, ms){
  let t = $("toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
  t.textContent = text; void t.offsetWidth; t.classList.add("on");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), ms || 1800);
}
// Stop a scan that is running (the Stop button and the Android back button both come here).
function abortScan(){
  if (!scanBusy) return false;
  scanAbort = true; discRun++;
  toast("Scan aborted");
  return true;
}
// Android back button: asked by the app before it offers to exit. Returns true if the page used the press.
window.__onBack = () => {
  if (!$("dlg").hidden) { $("dlgNo").click(); return true; }
  if (!$("logSheet").hidden) { $("logSheet").hidden = true; return true; }
  for (const [menu, btn] of [["sortMenu", "sortBtn"], ["msortMenu", "msortBtn"]]) {
    if (!$(menu).hidden) { $(menu).hidden = true; $(btn).setAttribute("aria-expanded", "false"); return true; }
  }
  if (abortScan()) return true;
  const sb = $("settingsBtn");
  if (sb && sb.getAttribute("aria-expanded") === "true") { sb.click(); return true; }
  if (anyPanelOpen()) { closePanels(true); return true; }
  return false;
};
// Discover unknown apps: open ports that aren't in the app list ({ port, ms }), and the ports hidden per console.
let unk = [], unkIp = "", discRun = 0, showOther = false;
const getIgn = () => { try { const o = JSON.parse(load("ps5ignore", "{}")); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } };
const ignoredFor = ip => new Set((getIgn()[ip] || []).map(Number));
function setIgnored(ip, set){ const o = getIgn(); if (set.size) o[ip] = [...set].sort((a, b) => a - b); else delete o[ip]; save("ps5ignore", JSON.stringify(o)); }
const unkVisible = ip => unkIp === ip ? unk.filter(u => !ignoredFor(ip).has(u.port)) : [];
function resetTiles(){
  shown.clear(); hiddenPicked.clear(); liveRun++;
  unk = []; unkIp = ""; discRun++; showOther = false;
  const ds = $("discStop"); if (ds) ds.hidden = true;
  const f = $("tileFilter"); if (f) f.value = "";
  const b = $("tilebar"); if (b) b.hidden = true;
}
let lastFound = [], lastIp = "";
let pins = new Set();
try { pins = new Set(JSON.parse(load("ps5pins", "[]")).map(Number)); } catch (e) {}
const savePins = () => { save("ps5pins", JSON.stringify([...pins])); syncShortcuts(); };

