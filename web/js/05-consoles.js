// ---- connection manager: saved consoles, status dots, and finding the console on the network ----
const CONNS_KEY = "ps5conns", CONNSEL_KEY = "ps5connsel";
let conns = [], connSel = "";
const newId = () => Math.random().toString(36).slice(2, 9);
// The console's own hardware ID, from its discovery reply. It stays the same when the router gives it a new address.
const cleanHid = h => { const x = String(h || "").toUpperCase().replace(/[^0-9A-Z]/g, ""); return x.length >= 6 && x.length <= 40 ? x : ""; };
function isPrivateIp(ip){
  const p = ip.split(".").map(Number);
  return p[0] === 10 || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168) ||
    (p[0] === 100 && p[1] >= 64 && p[1] <= 127) || (p[0] === 169 && p[1] === 254);   // Tailscale-style VPN and link-local, as the apps allow
}
function saveConns(){
  save(CONNS_KEY, JSON.stringify(conns.map(c => c.hid ? { id: c.id, name: c.name, ip: c.ip, hid: c.hid } : { id: c.id, name: c.name, ip: c.ip })));
  save(CONNSEL_KEY, connSel);
}
function loadConns(){
  const hadList = load(CONNS_KEY, null) !== null;   // once a console list has been saved (even an empty one), the old single IP is never carried over again
  try {
    const a = JSON.parse(load(CONNS_KEY, "[]"));
    if (Array.isArray(a)) conns = a.filter(c => c && validIp(String(c.ip || ""))).map(c => ({ id: String(c.id || newId()), name: String(c.name || "PS5").slice(0, 30), ip: String(c.ip), hid: cleanHid(c.hid), state: "" }));
  } catch (e) { conns = []; }
  connSel = load(CONNSEL_KEY, "");
  if (!conns.length && !hadList) {   // first run after the old single IP box: carry that IP over
    const old = load("ps5ip", "").trim();
    if (validIp(old) && isPrivateIp(old)) { conns.push({ id: newId(), name: "My PS5", ip: old, state: "" }); connSel = conns[0].id; saveConns(); }
  }
  if (!conns.some(c => c.id === connSel)) connSel = conns.length ? conns[0].id : "";
}
const activeConn = () => conns.find(c => c.id === connSel) || null;
function setDot(el, state){ el.className = "cdot" + (state ? " " + state : ""); }
const STATE_TEXT = { online: "Online", standby: "In rest mode", offline: "Offline", chk: "Checking\u2026", "": "Status unknown" };

function renderBar(){
  const c = activeConn();
  $("connIpText").textContent = c ? c.ip : "Add your console";
  $("connBar").title = c ? c.name + " \u2013 " + c.ip : "";
  $("connBar").classList.toggle("empty", !c);
  setDot($("connDot"), c ? c.state : "");
  $("connDot").title = c ? STATE_TEXT[c.state] || "" : "";
}
// Make the selected console the IP the rest of the page uses.
function applyActive(fire){
  const c = activeConn(), ip = c ? c.ip : "";
  if (ipEl.value !== ip) { ipEl.value = ip; if (fire) ipEl.dispatchEvent(new Event("input")); }
  renderBar();
}

// ---- is the console reachable? ----
const pingWait = {};
let pingSeq = 0;
window.__pingDone = (id, s) => { const f = pingWait[id]; if (f) { delete pingWait[id]; f(s); } };
async function consoleStatus(ip){
  if (NATIVE && typeof Android.pingConsole === "function") {
    const raw = String(await new Promise(res => {
      const id = "p" + (++pingSeq);
      pingWait[id] = res;
      setTimeout(() => { if (pingWait[id]) { delete pingWait[id]; res("offline"); } }, 3500);
      try { Android.pingConsole(id, ip); } catch (e) { delete pingWait[id]; res("offline"); }
    }));
    // The answer is the state, optionally followed by ":" and the console's hardware ID.
    const i = raw.indexOf(":"), s = i < 0 ? raw : raw.slice(0, i);
    if (s === "online" || s === "standby") return { state: s, hid: i < 0 ? "" : cleanHid(raw.slice(i + 1)) };
  }
  // No answer to the console's own "are you there" call: see whether any of the usual app ports answer.
  // Always the first 8 of the built-in list, so importing or re-sorting your own app list can't change this check.
  const sample = parsePorts(DEFAULT_PORTS).slice(0, 8);
  const rs = await Promise.all(sample.map(x => probe(ip, x.port).catch(() => ({ state: "closed" }))));
  if (rs.some(r => r.state === "open" || r.state === "odd")) return { state: "online", hid: "" };
  return { state: NATIVE ? "offline" : "", hid: "" };
}
function refreshDots(){
  renderBar(); syncIpButtons(); refreshHome();
  document.querySelectorAll("#connList .cdot[data-id]").forEach(el => {
    const c = conns.find(x => x.id === el.dataset.id);
    if (c) { setDot(el, c.state); el.title = STATE_TEXT[c.state] || ""; }
  });
}
async function checkConn(c, force){
  const before = c.state || "";
  if (force || !c.state) c.state = "chk";   // background re-checks keep the current dot instead of flickering
  refreshDots();
  const ip = c.ip, r = await consoleStatus(ip), s = r.state;
  let other = false;   // something answers here, but it is a different console
  if (conns.includes(c) && c.ip === ip) {
    c.state = s;
    if (r.hid && !c.hid) { c.hid = r.hid; saveConns(); }   // learn the console's ID the first time it answers
    else if (r.hid && c.hid !== r.hid) other = true;
  }
  refreshDots();
  if (conns.includes(c) && c.ip === ip && (s === "offline" || other)) followConsole(c);
  if (conns.includes(c) && c === activeConn() && s !== before) {
    if (before === "online" && s === "standby" && $("tv").hidden && !scanBusy) toast("Your PS5 went into rest mode.");
    // Back from rest mode (or offline) after a scan that found nothing or ran while it was asleep: offer a new scan.
    const ls = window.__lastScan;
    if (s === "online" && (before === "standby" || before === "offline") && ls && ls.ip === ip && (!ls.n || ls.st === "standby" || ls.st === "offline") && $("tv").hidden && !scanBusy) showWake(ip, before);
    refreshLiveDots();   // Show all apps: its dots follow the console straight away
  }
}
const checkAllConns = () => conns.forEach(c => checkConn(c));

// ---- "back online" bar ----
let wakeTimer = 0;
function hideWake(){ clearTimeout(wakeTimer); $("wakeBar").hidden = true; }
function showWake(ip, was){
  const c = activeConn();
  $("wakeText").textContent = (c && c.name ? c.name : "Your console") + (was === "standby" ? " woke up." : " is back online.");
  $("wakeBar").hidden = false;
  clearTimeout(wakeTimer); wakeTimer = setTimeout(hideWake, 20000);
}
$("wakeGo").onclick = () => { hideWake(); $("scan").click(); };
$("wakeX").onclick = hideWake;

// ---- Scan details sheet (narrow screens, where the left panel is hidden) ----
(function(){
  const t = $("diagText"), btn = $("logBtn"), sheet = $("logSheet");
  const sync = () => { btn.hidden = !t.textContent.trim(); };
  new MutationObserver(sync).observe(t, { childList: true, characterData: true, subtree: true });
  sync();
  const open = () => { $("lsText").innerHTML = t.innerHTML; sheet.hidden = false; $("lsClose").focus(); };
  const close = () => { sheet.hidden = true; };
  btn.onclick = open;
  $("lsClose").onclick = close;
  sheet.addEventListener("click", e => { if (e.target === sheet) close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !sheet.hidden) close(); });
  $("lsCopy").onclick = async () => {
    try { await navigator.clipboard.writeText(t.textContent); toast("Copied"); }
    catch (e) { const r = document.createRange(); r.selectNodeContents($("lsText")); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); toast("Select and copy"); }
  };
})();

// ---- the manager panel ----
function connNote(text, undo){
  const msg = $("connMsg");
  msg.textContent = text;
  if (!undo) return;
  const b = document.createElement("button");
  b.type = "button"; b.className = "ghost"; b.textContent = "Undo";
  b.onclick = () => { undo(); };
  msg.appendChild(b);
}
function openConnManager(){
  if ($("connForm").hidden) openPanel("conn");
  renderConn(); checkAllConns(); syncConnAdd();
}
function cleanName(name){ return name.trim().replace(/\s+/g, " ").slice(0, 30); }
function uniqueName(base){
  let n = base, i = 2;
  while (conns.some(c => c.name.toLowerCase() === n.toLowerCase())) n = base + " " + i++;
  return n;
}
// Returns an error message, or "" when this name/IP can be saved.
function connProblem(ip, excludeId){
  if (!validIp(ip)) return "Enter a full IP address: four numbers from 0 to 255, like 192.168.1.50.";
  if (!isPrivateIp(ip)) return "That isn\u2019t a home-network address. Use one like 192.168.1.50.";
  const dup = conns.find(c => c.ip === ip && c.id !== excludeId);
  if (dup) return "That IP is already saved as \u201C" + dup.name + "\u201D.";
  return "";
}
function syncConnAdd(){
  const ip = $("connIpIn").value.trim();
  const bad = connProblem(ip, null);
  $("connAdd").disabled = !!bad;
}
$("connIpIn").addEventListener("input", () => {
  const ip = $("connIpIn").value.trim();
  syncConnAdd();
  const bad = connProblem(ip, null);
  $("connMsg").textContent = !ip ? "Add your PS5 by typing its IP address, or let the app find it."
    : bad ? bad : "Ready to add. Give it a name if you like, then tap Add.";
});
function addConn(name, ip, selectIt, hid){
  const bad = connProblem(ip, null);
  if (bad) return bad;
  const c = { id: newId(), name: uniqueName(cleanName(name) || "PS5"), ip, hid: cleanHid(hid), state: "" };
  conns.push(c);
  if (selectIt || !activeConn()) connSel = c.id;
  saveConns(); applyActive(true); renderConn(); checkConn(c);
  return "";
}
$("connAdd").onclick = () => {
  const err = addConn($("connNameIn").value, $("connIpIn").value.trim(), true);
  if (err) { connNote(err); return; }
  const c = conns[conns.length - 1];
  $("connNameIn").value = ""; $("connIpIn").value = ""; syncConnAdd();
  connNote("Added \u201C" + c.name + "\u201D and selected it.");
};
[$("connNameIn"), $("connIpIn")].forEach(el => el.addEventListener("keydown", e => { if (e.key === "Enter" && !$("connAdd").disabled) $("connAdd").click(); }));
$("connDone").onclick = () => closePanels(true);
$("connBar").onclick = () => { if (!$("connForm").hidden) closePanels(true); else openConnManager(); };

function selectConn(id, close){
  connSel = id; saveConns(); applyActive(true); renderConn();
  const c = activeConn(); if (c) checkConn(c);
  if (close) closePanels(true);
}
function removeConn(c){
  const before = conns.slice(), beforeSel = connSel;
  conns = conns.filter(x => x !== c);
  if (connSel === c.id) connSel = conns.length ? conns[0].id : "";
  saveConns(); applyActive(true); renderConn();
  connNote("Removed \u201C" + c.name + "\u201D.", () => {
    conns = before; connSel = beforeSel; saveConns(); applyActive(true); renderConn(); checkAllConns();
    connNote("Restored \u201C" + c.name + "\u201D.");
  });
}
function makeConnRow(c){
  const li = document.createElement("li");
  const on = c.id === connSel;
  li.className = "mrow crow" + (on ? " sel" : "");
  li.innerHTML = '<span class="cdot" data-id=""></span><span class="cinfo"><span class="cn"></span><span class="ci"></span></span>'
    + '<button type="button" class="ghost use"></button><button type="button" class="ghost edit">Edit</button><button type="button" class="ghost danger del">Delete</button>';
  const dot = li.querySelector(".cdot");
  dot.dataset.id = c.id; setDot(dot, c.state); dot.title = STATE_TEXT[c.state] || "";
  li.querySelector(".cn").textContent = c.name;
  li.querySelector(".ci").textContent = c.ip;
  const use = li.querySelector(".use");
  use.textContent = on ? "In use" : "Use"; use.disabled = on; use.classList.toggle("inuse", on);
  use.onclick = e => { e.stopPropagation(); selectConn(c.id, true); };
  li.querySelector(".edit").onclick = e => { e.stopPropagation(); startConnEdit(li, c); };
  li.querySelector(".del").onclick = e => { e.stopPropagation(); removeConn(c); };
  li.addEventListener("click", () => { if (li.classList.contains("editing")) return; if (!on) selectConn(c.id, true); });
  return li;
}
function startConnEdit(li, c){
  li.className = "mrow editing";
  li.innerHTML = '<input type="text" class="en" aria-label="Console name" autocomplete="off" maxlength="30"><input type="text" class="ep" inputmode="decimal" aria-label="IP address" autocomplete="off" spellcheck="false">'
    + '<button type="button" class="save">Save</button><button type="button" class="ghost cancel">Cancel</button><p class="hint emsg" role="alert"></p>';
  const en = li.querySelector(".en"), ep = li.querySelector(".ep"), msg = li.querySelector(".emsg");
  en.value = c.name; ep.value = c.ip;
  const cancel = () => li.replaceWith(makeConnRow(c));
  const saveIt = () => {
    const ip = ep.value.trim(), bad = connProblem(ip, c.id);
    if (bad) { msg.textContent = bad; return; }
    const changedIp = ip !== c.ip;
    c.name = cleanName(en.value) || c.name; c.ip = ip;
    if (changedIp) { c.state = ""; c.hid = ""; }   // a new address may be a different console: learn its ID again
    saveConns(); applyActive(true); renderConn();
    connNote("Saved \u201C" + c.name + "\u201D.");
    if (changedIp) checkConn(c);
  };
  li.querySelector(".save").onclick = saveIt;
  li.querySelector(".cancel").onclick = cancel;
  li.addEventListener("keydown", e => { if (e.key === "Enter") saveIt(); else if (e.key === "Escape") cancel(); });
}
function renderConn(){
  const ul = $("connList");
  ul.innerHTML = "";
  if (!conns.length) { ul.innerHTML = '<li class="hint">No consoles saved yet. Add one above.</li>'; return; }
  conns.forEach(c => ul.appendChild(makeConnRow(c)));
}

// ---- find my PS5 (Android / Windows / Linux apps) ----
const CAN_DISCOVER = NATIVE && typeof Android.discover === "function";
let discovering = false;
// One search at a time: a second caller gets the answer to the search already running.
let discoverP = null;
function discoverOnce(){
  if (discoverP) return discoverP;
  return discoverP = new Promise(res => {
    let done = false, t = 0;
    const finish = json => {
      if (done) return;
      done = true; clearTimeout(t); discoverP = null;
      let r; try { r = JSON.parse(json); } catch (e) { r = { ok: false, error: "Couldn\u2019t read the result." }; }
      res(r);
    };
    window.__discoverDone = finish;
    t = setTimeout(() => finish(JSON.stringify({ ok: false, error: "The search timed out. Try again." })), 12000);
    try { Android.discover(); } catch (e) { finish(JSON.stringify({ ok: false, error: "Couldn\u2019t start the search." })); }
  });
}
// Saved consoles keep the console's hardware ID. If a console now answers at another address, update the saved one.
function relink(found){
  const byHid = {};
  found.forEach(f => { const h = cleanHid(f.hid); if (h) byHid[h] = f; });
  let changed = false;
  conns.forEach(c => {   // learn the ID of a saved console that doesn't have one yet
    if (c.hid) return;
    const f = found.find(x => x.ip === c.ip && cleanHid(x.hid)), h = f ? cleanHid(f.hid) : "";
    if (h && !conns.some(o => o.hid === h)) { c.hid = h; changed = true; }
  });
  const moves = conns.filter(c => c.hid && byHid[c.hid] && byHid[c.hid].ip !== c.ip);
  const newIp = c => moves.includes(c) ? byHid[c.hid].ip : c.ip;
  const ips = conns.map(newIp);
  if (moves.length && new Set(ips).size === ips.length && moves.every(c => validIp(newIp(c)) && isPrivateIp(newIp(c)))) {
    const resume = !!wake && moves.some(c => c.id === wake.id);
    if (resume) stopWake();
    const ign = getIgn();
    moves.forEach(c => {
      const f = byHid[c.hid], old = c.ip;
      if (ign[old] && !ign[f.ip]) { ign[f.ip] = ign[old]; delete ign[old]; save("ps5ignore", JSON.stringify(ign)); }   // keep hidden ports with the console
      c.ip = f.ip; c.state = f.standby ? "standby" : "online";
    });
    saveConns(); applyActive(true); renderConn(); refreshDots();
    toast(moves.length === 1 ? "\u201C" + moves[0].name + "\u201D moved to " + moves[0].ip + ". Address updated." : "Updated the addresses of " + moves.length + " consoles.", 4200);
    if (resume) startWake();
    return moves;
  }
  if (changed) saveConns();
  return [];
}
// A saved console stopped answering: look for it on the network by its ID. Quietly, and not more than once every 90 seconds.
async function followConsole(c){
  if (!CAN_DISCOVER || !c.hid || discovering || document.visibilityState !== "visible" || Date.now() - (c.followAt || 0) < 90000) return;
  c.followAt = Date.now();
  const r = await discoverOnce();
  if (r && r.ok && !discovering) relink(r.found || []);
}
function showFound(r){
  const ul = $("connFound");
  ul.innerHTML = "";
  $("connFoundLbl").hidden = true;
  if (!r.ok) { ul.hidden = true; connNote(r.error || "The search didn\u2019t work."); return; }
  const found = r.found || [];
  relink(found);
  if (!found.length) {
    ul.hidden = true;
    connNote("No PS5 answered. Check the console is on (or in rest mode with Remote Play enabled) and this device is on the same Wi-Fi. You can still add it by IP address above.");
    return;
  }
  ul.hidden = false; $("connFoundLbl").hidden = false;
  connNote("Found " + found.length + (found.length === 1 ? " PS5" : " consoles") + ". Tap Add to save it.");
  found.forEach(f => {
    const li = document.createElement("li");
    li.className = "mrow crow";
    li.style.cursor = "default";
    li.innerHTML = '<span class="cdot"></span><span class="cinfo"><span class="cn"></span><span class="ci"></span></span><button type="button" class="add"></button>';
    setDot(li.querySelector(".cdot"), f.standby ? "standby" : "online");
    li.querySelector(".cn").textContent = f.name || "PS5";
    li.querySelector(".ci").textContent = f.ip + (f.standby ? " \u00B7 rest mode" : "");
    const b = li.querySelector(".add");
    const saved = () => conns.some(c => c.ip === f.ip);
    const sync = () => { b.textContent = saved() ? "Saved" : "Add"; b.disabled = saved(); b.className = "add" + (saved() ? " ghost" : ""); };
    sync();
    b.onclick = () => {
      const err = addConn(f.name || "PS5", f.ip, true, f.hid);
      if (err) connNote(err); else connNote("Added \u201C" + conns[conns.length - 1].name + "\u201D and selected it.");
      sync();
    };
    ul.appendChild(li);
  });
}
if (CAN_DISCOVER) {
  $("connScan").hidden = false;
  $("connScan").onclick = () => {
    if (discovering) return;
    discovering = true;
    const btn = $("connScan");
    btn.disabled = true; btn.textContent = "Looking\u2026";
    $("connFound").hidden = true; $("connFoundLbl").hidden = true; $("connFound").innerHTML = "";
    connNote("Looking for your PS5 on this Wi-Fi network. This takes a few seconds\u2026");
    discoverOnce().then(r => {
      discovering = false; btn.disabled = false; btn.textContent = "Find my PS5";
      showFound(r);
    });
  };
}

loadConns();
applyActive(false);
setInterval(() => {   // keep the dot on the main page fresh (quiet when the app is hidden or tabs are open)
  if (document.visibilityState !== "visible" || scanBusy || !$("tv").hidden) return;
  const c = activeConn(); if (c) checkConn(c);
  if (!$("connForm").hidden) conns.forEach(x => { if (x !== c) checkConn(x); });
}, 45000);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    const c = activeConn(); if (c) checkConn(c); checkPins(true);
    if (Date.now() - liveAt > 10000) refreshLiveDots();
  }
});

// ---- empty IP box: show the "add your console" card by default ----
function homeNotice(){
  const c = activeConn();
  if (!c) return Object.assign(ipNotice(""), { kind: "home", state: "none" });
  const base = { kind: "home", state: c.state || "unknown", chip: c.ip, dot: ["online", "standby", "offline"].includes(c.state) ? c.state : ((c.state === "chk" || NATIVE) ? "chk" : "") };
  if (c.state === "chk" || !c.state && NATIVE)
    return Object.assign(base, { dot: "chk", title: "Checking the connection\u2026", why: "Looking for " + c.name + " at " + c.ip + ". This only takes a moment." });
  if (c.state === "offline")
    return Object.assign(base, {
      title: "Can\u2019t find your PS5",
      why: !netPermOk() ? "Android is blocking this app from reaching devices on your home network, so nothing can answer at " + c.ip + "."
        : "Nothing answered at " + c.ip + ". Check that the console is switched on (or in rest mode), that this device is on the same network, and that the IP address is right.",
      tip: !netPermOk() ? "Allow Local network access for this app in Android settings, then tap Check again."
        : CAN_DISCOVER ? "Not sure of the IP? Open the connection manager and tap Find my PS5."
        : "You can find the IP on the console under Settings \u203A Network \u203A Connection Status.",
      btn: "Check again", onBtn: () => checkConn(c, true),
      btn2: !netPermOk() ? "Open settings" : "Connection manager", onBtn2: !netPermOk() ? () => { try { Android.openAppSettings(); } catch (e) {} } : () => openConnManager() });
  const guide = [
    ["Scan apps", "Checks every app on your list and shows the ones that are running on your console right now.", "scan"],
    ["Show all apps", "Lists every app on your list without checking, so you can open any of them yourself.", "showAll"],
    ["Manage apps", "Add, rename or remove apps, and import or export your list.", "manageToggle"]];
  if (c.state === "standby")
    return Object.assign(base, { title: "Your PS5 is in rest mode",
      why: c.name + " answered at " + c.ip + " but is asleep, so its apps are not running. Wake it up, or let the app wait and scan for you as soon as it is online.",
      btn: "Scan when it wakes", onBtn: () => startWake(), btn2: "Check again", onBtn2: () => checkConn(c, true), guide });
  return Object.assign(base, {
    title: c.state === "online" ? "Connected" : "Ready to scan",
    why: (c.state === "online" ? c.name + " is answering at " + c.ip + "." : "Using " + c.name + " at " + c.ip + ".") + " Tap Scan apps to see what\u2019s running.",
    guide });
}
// The default view of the results area: add a console, can\u2019t find it, or a short guide to the buttons.
function showHome(){
  lastMode = ""; syncShowAll();
  $("results").hidden = false;
  $("actions").hidden = true; $("popupHint").hidden = true; $("blocked").hidden = true;
  resultsIp = validIp(ipEl.value.trim()) ? ipEl.value.trim() : "";
  showNotice(homeNotice());
}
// A status change can alter the card, but only swap it if it is still the home card on screen.
function refreshHome(){
  const first = $("list").firstElementChild;
  if (!first || !first.dataset || first.dataset.kind !== "home" || scanBusy) return;
  const c = activeConn(), want = c ? (c.state || "unknown") : "none";
  if (first.dataset.state !== want) showNotice(homeNotice());
}
// ---- waiting for a sleeping console ----
// "Scan when it wakes": re-checks the console every few seconds and starts the scan the moment it is online.
let wake = null;   // { id, ip, until } while waiting
const WAKE_MAX = 10 * 60 * 1000;
function stopWake(){ wake = null; }
function startWake(){
  const c = activeConn();
  if (!c || scanBusy) return;
  const w = wake = { id: c.id, ip: c.ip, until: Date.now() + WAKE_MAX };
  lastMode = ""; syncShowAll();
  $("results").hidden = false; $("actions").hidden = true; $("popupHint").hidden = true; $("blocked").hidden = true; $("diagText").textContent = "";
  showNotice({ kind: "wait", state: "wait", chip: c.ip, dot: "chk", title: "Waiting for your PS5 to wake up",
    why: "Checking " + c.name + " at " + c.ip + " every few seconds. As soon as it is online, the scan starts by itself. This stops after 10 minutes.",
    tip: "Wake the console with the controller\u2019s PS button or the power button.",
    btn: "Stop waiting", onBtn: () => { stopWake(); showHome(); } });
  wakeLoop(w);
}
async function wakeLoop(w){
  while (wake === w) {
    const c = activeConn();
    if (!c || c.id !== w.id || c.ip !== w.ip) { stopWake(); return; }   // another console was picked
    if (document.visibilityState === "visible") {
      await checkConn(c);
      if (wake !== w) return;
      if (c.state === "online") { stopWake(); toast("Your PS5 is online. Scanning\u2026"); $("scan").click(); return; }
      if (Date.now() > w.until) {
        stopWake();
        showNotice({ kind: "home", state: c.state || "unknown", chip: c.ip, dot: [ "online", "standby", "offline" ].includes(c.state) ? c.state : "",
          title: "Your PS5 didn\u2019t wake up", why: c.name + " still hasn\u2019t come online after 10 minutes.",
          btn: "Wait again", onBtn: () => startWake(), btn2: "Check again", onBtn2: () => checkConn(c, true) });
        return;
      }
    }
    await new Promise(r => setTimeout(r, 4000));
  }
}
// Scan console and Show all apps wait for a complete, valid IP; everything is locked while a scan runs.
// (Show all apps stays usable while its boxes are open, so they can always be hidden.)
function syncIpButtons(){
  const ok = validIp(ipEl.value.trim());
  // Scanning and listing need a console that is answering (green dot). A plain browser can't check, so it only needs the IP.
  const c = activeConn();
  const live = !!c && ok && (c.state === "online" || !NATIVE);
  $("scan").disabled = scanBusy || !live;
  $("showAll").disabled = scanBusy || (!live && !allShown());
  const why = live || scanBusy ? "" : (c ? "Waiting for your console to show a green light" : "Add your console first");
  $("scan").title = why; $("showAll").title = why;
  document.querySelectorAll(".guide button.gl").forEach(b => { b.disabled = $(b.dataset.target).disabled; });
  $("manageToggle").disabled = scanBusy;
  $("connBar").disabled = scanBusy;
  // The consoles in the side panel (and its "Add or edit consoles" button) are locked too, so nobody switches mid-scan.
  document.querySelectorAll("#sideConsoles button").forEach(b => { b.disabled = scanBusy; });
}
ipEl.addEventListener("input", () => {
  const ip = ipEl.value.trim();
  if (!scanBusy) {
    // Whatever is on screen belongs to the console it was made for: a different (or missing) console means
    // closing it and showing the home card again, so the next scan / show all uses the new IP.
    if (!validIp(ip) || ip !== resultsIp) {
      const managing = anyPanelOpen();
      showHome();
      if (managing) { $("results").hidden = true; resultsStash = true; }
    }
  }
  syncIpButtons();
});
{ const a = activeConn(); if (a) checkConn(a); }
showHome();
syncIpButtons();

// ---- export / import the app list ----
function parseImport(text){
  const out = [];
  const add = (port, name) => {
    port = parseInt(port, 10); name = String(name || "").trim().replace(/\s+/g, " ").slice(0, 60);
    if (port >= 1 && port <= 65535 && name) out.push([port, name]);
  };
  let data = null;
  try { data = JSON.parse(text); } catch (e) {}
  const list = Array.isArray(data) ? data : (data && Array.isArray(data.apps) ? data.apps : null);
  if (list) {
    list.forEach(it => {
      if (it && typeof it === "object") add(it.port, it.name);
      else if (typeof it === "string") { const m = it.trim().match(/^(\d{1,5})\s+(.+)$/); if (m) m[2].split(" / ").forEach(n => add(m[1], n)); }
    });
  } else {
    text.split(/\r?\n/).forEach(line => { const m = line.trim().match(/^(\d{1,5})\s+(.+)$/); if (m) m[2].split(" / ").forEach(n => add(m[1], n)); });
  }
  return out;
}
function manageNote(text, undoTo){
  const msg = $("manageMsg");
  msg.textContent = text;
  if (undoTo == null) return;
  const undo = document.createElement("button");
  undo.type = "button"; undo.className = "ghost"; undo.textContent = "Undo";
  undo.onclick = () => {
    portsEl.value = undoTo; save("ps5ports2", undoTo); renderManage();
    msg.textContent = "Previous list restored.";
    if (allShown()) showAllApps();
  };
  msg.appendChild(undo);
}
$("exportApps").onclick = () => {
  const rows = appRows(false);   // the saved order, so importing the file later puts the list back exactly as it was
  const name = "PS5WebUI-applist.json";
  const text = JSON.stringify({ app: "PS5 Web UI Finder", version: 1, apps: rows.map(r => ({ name: r.name, port: r.port })) }, null, 2);
  const done = where => {
    manageNote(where === "cancelled" ? "Export cancelled."
      : where ? "Exported " + rows.length + " apps to " + where + "." : "Couldn\u2019t save the file.");
    if (where !== "cancelled") toast(where ? "Saved " + (/\.json$/i.test(where) ? where : "app list to " + where) : "Couldn\u2019t save the file", 2600);
  };
  if (window.Android && typeof Android.saveFile === "function") {
    // Android shows a "save as" screen and answers later through window.__saveDone; the desktop app answers right away.
    new Promise(resolve => {
      window.__saveDone = resolve;
      try { Promise.resolve(Android.saveFile(name, text)).then(v => { if (v !== undefined && v !== null) resolve(v); }, () => resolve("")); }
      catch (e) { resolve(""); }
    }).then(done);
    return;
  }
  try {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    done("your downloads");
  } catch (e) { done(""); }
};
$("importApps").onclick = () => $("importFile").click();
$("importFile").onchange = async e => {
  const f = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!f) return;
  let text;
  try { text = await f.text(); } catch (err) { manageNote("Couldn\u2019t read that file."); toast("Couldn\u2019t read that file", 2600); return; }
  importAppText(text);
};
function importAppText(text){
  let bk = null; try { bk = JSON.parse(text); } catch (err) {}
  if (bk && bk.kind === "backup" && bk.data) { manageNote("That\u2019s a settings backup. Use Restore in Settings."); toast("That\u2019s a settings backup. Use Restore in Settings", 3200); return; }
  const entries = parseImport(text);
  if (!entries.length) { manageNote("No apps found in that file."); toast("No apps found in that file", 2600); return; }
  const before = portsEl.value;
  let next = "";
  for (const [port, name] of entries) next = putApp(next, port, name);   // exactly what was in the file
  portsEl.value = next; save("ps5ports2", next); renderManage();
  manageNote("Imported " + appRows().length + " apps. Your list now matches the file.", before !== next ? before : null);
  toast("Imported " + appRows().length + " apps", 2600);
  if (allShown()) showAllApps();
}

