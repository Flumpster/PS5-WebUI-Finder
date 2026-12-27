// ---- version and update check (looks at the newest release on GitHub) ----
const REPO = "Flumpster/PS5-WebUI-Finder";
const RELEASES_PAGE = "https://github.com/" + REPO + "/releases/latest";
let appVersion = "";
const verParts = v => { const m = String(v).trim().replace(/^v/i, "").match(/^(\d+)\.(\d+)(?:\.(\d+))?/); return m ? [+m[1], +m[2], +(m[3] || 0)] : null; };
function isNewer(a, b){
  const x = verParts(a), y = verParts(b);
  if (!x || !y) return false;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}
function getAppVersion(){
  try { if (window.Android && typeof Android.appVersion === "function") return Promise.resolve(Android.appVersion()).then(v => String(v || ""), () => ""); } catch (e) {}
  return Promise.resolve("");
}
// the newest release, or with test set the newest test build, which keeps its version in its title
async function fetchLatest(test){
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch("https://api.github.com/repos/" + REPO + "/releases/" + (test ? "tags/latest-test" : "latest"), { headers: { Accept: "application/vnd.github+json" }, signal: ctl.signal, cache: "no-store" });
    if (r.status === 404) return { none: true };
    if (!r.ok) {
      const e = new Error("http " + r.status);
      // GitHub only answers so many checks an hour from one internet connection
      if ((r.status === 403 || r.status === 429) && r.headers.get("x-ratelimit-remaining") === "0") e.until = +r.headers.get("x-ratelimit-reset") * 1000;
      throw e;
    }
    const j = await r.json(), tag = String((test ? j.name : j.tag_name) || "");
    if (!verParts(tag)) throw new Error("bad tag");
    const page = String(j.html_url || "").startsWith("https://github.com/") ? String(j.html_url) : RELEASES_PAGE;
    const assets = (Array.isArray(j.assets) ? j.assets : []).map(a => ({ name: String(a.name || ""), url: String(a.browser_download_url || "") })).filter(a => a.url.startsWith("https://github.com/"));
    return { tag, version: tag.replace(/^v/i, ""), page, assets };
  } finally { clearTimeout(timer); }
}
function openOutside(url){
  try { if (window.Android && typeof Android.openUrl === "function") { Android.openUrl(url); return; } } catch (e) {}
  window.open(url, "_blank", "noopener");
}
// ---- downloading and installing an update inside the app ----
const updKind = () => window.__DESKTOP ? (/windows/i.test(navigator.userAgent) ? "windows" : "linux") : "android";
const canSelfUpdate = () => !!(window.Android && typeof Android.updateStart === "function" && typeof Android.updateStatus === "function");
function updView(o){
  const box = $("dlg"), ok = $("dlgOk"), no = $("dlgNo"), bar = $("dlgBar");
  $("dlgTitle").textContent = o.title; $("dlgText").textContent = o.text;
  $("dlgText").style.paddingBottom = o.pct == null ? "" : "12px";
  bar.hidden = o.pct == null;
  bar.classList.toggle("ind", o.pct != null && o.pct < 0);
  bar.firstElementChild.style.width = o.pct != null && o.pct >= 0 ? Math.min(100, o.pct) + "%" : "";
  ok.hidden = !o.ok; no.hidden = !o.no;
  ok.textContent = o.ok || ""; no.textContent = o.no || "";
  ok.classList.toggle("pri", true);
  ok.onclick = o.onOk || null; no.onclick = o.onNo || null;
  box.onclick = null;
  box.hidden = false;
  (o.ok ? ok : no).focus();
}
function updHide(){
  const box = $("dlg"), ok = $("dlgOk"), no = $("dlgNo");
  box.hidden = true; $("dlgBar").hidden = true; $("dlgText").style.paddingBottom = "";
  ok.hidden = no.hidden = false; ok.classList.remove("pri"); ok.onclick = no.onclick = box.onclick = null;
}
async function runUpdate(rel){
  const kind = updKind();
  // Windows: a Program Files install (made by the installer) updates with the installer file, any other copy with the portable exe.
  let winKind = "exe";
  if (kind === "windows") { try { winKind = String(await Promise.resolve(Android.updateKind())); } catch (e) {} }
  const want = { android: /\.apk$/i, windows: winKind === "setup" ? /-setup\.exe$/i : /^ps5webui\.exe$/i, linux: /\.appimage$/i }[kind];
  const file = rel.assets.find(a => want.test(a.name));
  if (!canSelfUpdate()) { openOutside(rel.page); return; }   // not inside the app: the release page is the only way
  if (!file) {   // the release exists but this platform's file isn't attached to it (yet)
    updHide();
    toast("The " + ({ android: "Android", windows: "Windows", linux: "Linux" }[kind] || "update") + " file for version " + rel.version + " isn\u2019t on the release yet. Try again in a few minutes.", 5200);
    return;
  }
  const sums = rel.assets.find(a => a.name.toLowerCase() === "sha256sums-" + kind + ".txt");
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const mb = n => (n / 1048576).toFixed(1) + " MB";
  const status = async () => { const r = await Promise.resolve(Android.updateStatus()); return typeof r === "string" ? JSON.parse(r) : r; };
  const fail = msg => updView({ title: "Update failed", text: msg, ok: "Try again", no: "Close", onOk: start, onNo: updHide });
  const ready = () => updView({ title: "Ready to install", text: "Version " + rel.version + " has been downloaded and checked.", ok: "Install now", no: "Later", onOk: install, onNo: updHide });
  // One bar for the whole update, from nothing to full. The download takes the first part, then installing carries on
  // from where it stopped. It never goes back and never turns into a scanning bar.
  let shown = 0, closed = false;
  const shut = () => { closed = true; updHide(); };   // Close means stay closed, while the install carries on
  const go = (o, pct) => { if (closed) return; shown = Math.max(shown, Math.min(100, pct)); updView({ ...o, pct: shown }); };
  async function start(){
    if (!sums) { fail("This release has no fingerprint file for the download yet, so it can\u2019t be checked. Try again in a few minutes."); return; }
    shown = 0; closed = false;
    go({ title: "Downloading update", text: "Starting\u2026", no: "Cancel", onNo: () => { try { Android.updateCancel(); } catch (e) {} } }, 0);
    try { await Promise.resolve(Android.updateStart(file.url, sums ? sums.url : "")); } catch (e) { fail(String(e && e.message || e)); return; }
    for (;;) {
      await sleep(250);
      let s;
      try { s = await status(); } catch (e) { fail("The update stopped unexpectedly."); return; }
      if (s.phase === "downloading") {
        go({ title: "Downloading update", text: s.total ? mb(s.received) + " of " + mb(s.total) : mb(s.received), no: "Cancel", onNo: () => { try { Android.updateCancel(); } catch (e) {} } }, s.total ? s.received / s.total * 88 : 88 * (1 - Math.exp(-s.received / 2e7)));   // the download is the first 88 percent
      } else if (s.phase === "done") { go({ title: "Installing update", text: "Checked. Handing it to Android\u2026", no: "Close", onNo: shut }, 90); install(); return; }   // the download passed its check, so go straight to installing
      else if (s.phase === "idle") { updHide(); return; }   // cancelled
      else { fail(s.error || "The download didn\u2019t work."); return; }
    }
  }
  async function install(){
    let r;
    try { r = String(await Promise.resolve(Android.updateInstall())); } catch (e) { r = "error:" + e; }
    if (r === "permission") {
      updView({ title: "One more step", text: "Android needs your OK first. Switch on \u201cAllow from this source\u201d in the screen that opened, then come back and tap Install now.", ok: "Install now", no: "Close", onOk: install, onNo: updHide });
    } else if (r === "manual") {
      updView({ title: "Update by hand", text: "This copy can\u2019t replace itself, so the new version has to be installed from GitHub.", ok: "Open the page", no: "Close", onOk: () => { openOutside(rel.page); updHide(); }, onNo: updHide });
    } else if (r.startsWith("error")) { fail(r.slice(6) || "The update couldn\u2019t be installed."); }
    else if (r === "none") { ready(); }
    else if (kind !== "android") {
      go({ title: "Installing update", text: "The app is closing so the update can be put in place. It opens again when it is done." }, 96);
    } else {
      go({ title: "Installing update", text: "Waiting for Android\u2026", no: "Close", onNo: shut }, 92);
      for (let i = 0; i < 2400; i++) {   // up to 10 minutes; the app is replaced (and restarted) by Android when the install finishes
        await sleep(250);
        let s; try { s = await status(); } catch (e) { return; }
        if (closed) { if (s.phase === "error") toast(s.error || "Android couldn\u2019t install the update.", 5200); if (s.phase === "error" || s.phase === "done") return; continue; }
        if (s.phase === "prompt") go({ title: "Installing update", text: "Follow the Android screen to finish installing.", no: "Close", onNo: shut }, shown);
        else if (s.phase === "done") { ready(); return; }   // the install screen was cancelled
        else if (s.phase === "error") { fail(s.error || "Android couldn\u2019t install the update."); return; }
        else if (s.phase === "installed") { go({ title: "Updated", text: "The new version is installed.", no: "Close", onNo: shut }, 100); return; }
        else go({ title: "Installing update", text: "Waiting for Android\u2026", no: "Close", onNo: shut }, shown + 0.15);   // creeps on slowly so it never looks stuck
      }
    }
  }
  start();
}
// a test build counts as newer than the release it is numbered from, and by its test number after that
const testNo = v => +((String(v).match(/-test\.(\d+)/) || [])[1] || 0);
const isNewerTest = (a, b) => isNewer(a, b) || (!isNewer(b, a) && testNo(a) > testNo(b));
const dvOn = () => updKind() === "android" && load("ps5dev", "") === "1";   // test builds are Android only
async function newerTest(){
  try { const t = await fetchLatest(true); return !t.none && isNewerTest(t.version, appVersion) && t.assets.some(a => /\.apk$/i.test(a.name)) ? t : null; } catch (e) { return null; }
}
const hasApk = rel => rel.assets.some(a => /\.apk$/i.test(a.name));
// a release numbered above the test goes straight on, so there is one install and not two
const releaseWins = (rel, test) => !rel.none && hasApk(rel) && isNewer(rel.version, test.version);
(function(){
  const num = $("verNum"), msg = $("verMsg"), chk = $("verCheck"), get = $("verGet");
  const LATER = "ps5updlater";
  let latest = null;
  const found = rel => { latest = rel; get.hidden = false; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function manual(){
    msg.textContent = "Checking\u2026"; chk.disabled = true; get.hidden = true;
    try {
      let test = dvOn() && appVersion ? await newerTest() : null, full = null;
      if (test) { try { full = await fetchLatest(); } catch (e) {} if (full && releaseWins(full, test)) test = null; }
      const rel = test || full || await fetchLatest();
      if (test) { found(test); msg.textContent = "Version " + test.version + " is available."; }
      else if (rel.none) msg.textContent = "No release has been published yet.";
      else if (!appVersion) { found(rel); msg.textContent = "The newest release is " + rel.tag + "."; }
      else if (isNewer(rel.version, appVersion)) { found(rel); msg.textContent = "Version " + rel.version + " is available."; }
      else msg.textContent = "You\u2019re up to date. Last checked today at " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + ".";
    } catch (e) {
      msg.textContent = e.until ? "GitHub has had too many checks from your connection. Try again after " + new Date(e.until).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + "."
        : "Couldn\u2019t reach GitHub. Check your internet connection and try again." + (/^http /.test(e.message) ? " (" + e.message + ")" : "");
    }
    chk.disabled = false;
  }
  chk.onclick = manual;
  // a quick check as soon as Settings opens
  $("settingsBtn").addEventListener("click", () => { if ($("settingsBtn").getAttribute("aria-expanded") === "true" && !chk.disabled) manual(); });
  get.onclick = () => { if (latest) runUpdate(latest); };
  // When the app starts: look quietly, and offer the update once the intro has finished.
  async function atStart(){
    const testing = dvOn();
    if (!testing && /-test/i.test(appVersion)) return;   // a test build never offers a release, Settings still checks on request
    let rel = testing && appVersion ? await newerTest() : null, isTest = !!rel;
    if (rel) { try { const full = await fetchLatest(); if (releaseWins(full, rel)) { rel = full; isTest = false; } } catch (e) {} }
    if (!rel) { try { rel = await fetchLatest(); } catch (e) { return; } }
    if (!isTest && (rel.none || !appVersion || !isNewer(rel.version, appVersion))) return;
    if (updKind() === "android" && !hasApk(rel)) return;   // the release is up but the Android file isn't built yet
    found(rel); msg.textContent = "Version " + rel.version + " is available.";
    try { const l = JSON.parse(load(LATER, "{}")); if (l.v === rel.version && Date.now() - l.t < 864e5) return; } catch (e) {}
    for (let i = 0; i < 80 && (!document.body.classList.contains("ready") || !$("dlg").hidden); i++) await sleep(500);
    if (!$("dlg").hidden) return;
    const yes = await askConfirm("Update available", "Version " + rel.version + " is ready. You have " + appVersion + ". Download it now?", "Download", "Later", true);
    if (yes) runUpdate(rel); else save(LATER, JSON.stringify({ v: rel.version, t: Date.now() }));
  }
  let taps = 0;
  // the preview (no app behind it) shows the rows too
  const app = (n, ...a) => { try { if (window.Android && typeof Android[n] === "function") return Android[n](...a); } catch (e) {} };
  const dvSwitches = [["dv-touch", "showTouches", "setShowTouches"], ["dv-gest", "gestureLog", "setGestureLog"], ["dv-slow", "slowAnimations", "setSlowAnimations"]];
  const dvShow = () => {
    const on = dvOn();
    $("dv-row").hidden = !on;
    document.querySelectorAll(".dv-more").forEach(r => { r.hidden = !on; });
    if (updKind() === "android") app("setDevMode", on);
    dvSwitches.forEach(([id, get]) => $(id).setAttribute("aria-checked", String(on && app(get) === true)));
  };
  dvSwitches.forEach(([id, , set]) => { $(id).onclick = () => { const on = $(id).getAttribute("aria-checked") !== "true"; $(id).setAttribute("aria-checked", String(on)); app(set, on); }; });
  // a block of text in the app's own box, with Share
  const dvText = (title, text) => {
    const shut = () => { $("dlg").classList.remove("dv-pre"); updHide(); };
    $("dlg").classList.add("dv-pre");
    updView({ title, text, ok: "Share", no: "Close", onOk: () => app("devShare", title, text), onNo: shut });
  };
  $("dv-log").onclick = () => dvText("Crash and error log", app("devLog") || "Nothing has gone wrong since developer mode was turned on.");
  $("dv-clear").onclick = () => { app("clearDevLog"); toast("Log cleared"); };
  $("dv-device").onclick = () => dvText("Device details", app("deviceDetails") || "Only available in the app.");
  if (dvOn() && app("slowAnimations") === true) app("setSlowAnimations", true);
  num.parentElement.addEventListener("click", () => { if (updKind() !== "android" || dvOn() || ++taps < 10) return; taps = 0; save("ps5dev", "1"); dvShow(); toast("Developer mode on"); });
  $("dv-sw").onclick = () => { save("ps5dev", ""); dvShow(); toast("Developer mode off"); };
  dvShow();
  getAppVersion().then(v => { appVersion = v; num.textContent = v ? "v" + v : "unknown"; atStart(); });
  // Look again when the app comes back to the front after an hour or more away.
  let awayAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { awayAt = Date.now(); return; }
    if (awayAt && Date.now() - awayAt >= (dvOn() ? 6e4 : 36e5) && $("dlg").hidden) atStart();
    awayAt = 0;
  });
})();

