// ---- manage / delete apps and ports ----
const LINE_RE = /^(\d{1,5})\s*(.*)$/;
// One row per app per port (a port line like "8888 A / B" gives two rows).
function appRows(sorted = true){
  const rows = [], seen = new Set();
  for (const line of portsEl.value.split("\n")) {
    const m = line.trim().match(LINE_RE);
    if (!m) continue;
    const port = +m[1];
    if (port < 1 || port > 65535 || seen.has(port)) continue;
    seen.add(port);
    const names = m[2].split(" / ").map(x => x.trim()).filter(Boolean);
    (names.length ? names : ["Web service"]).forEach(name => rows.push({ port, name }));
  }
  return sorted ? rows.sort(byName) : rows;
}
function renderManage(){
  const ul = $("manageList");
  ul.innerHTML = "";
  const all = appRows();
  const q = ($("manageSearch").value || "").trim().toLowerCase();
  const rows = sortApps(q ? all.filter(r => r.name.toLowerCase().includes(q) || String(r.port).includes(q)) : all, "", SET.msort);
  if (!all.length) { ul.innerHTML = '<li class="hint">Nothing in the list. Add an app or reset to defaults.</li>'; return; }
  if (!rows.length) { ul.innerHTML = '<li class="hint">No apps match.</li>'; return; }
  for (const r of rows) ul.appendChild(makeRow(r));
}
const PENCIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>';
const TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 7h15M10 11v6M14 11v6M6.5 7l1 12h9l1-12M9 7V4.5h6V7"/></svg>';
function makeRow(r){
  const li = document.createElement("li");
  li.className = "mrow mcard";
  li.style.setProperty("--c", SYMBOLS[r.port % SYMBOLS.length].c);   // each app keeps its colour, as on the results tiles
  li.innerHTML = '<span class="mn"></span><span class="mmeta"><span class="mchip">Port</span></span>'
    + '<span class="mact"><button type="button" class="mi edit" title="Edit">' + PENCIL + '</button><button type="button" class="mi del" title="Delete">' + TRASH + '</button></span>';
  li.querySelector(".mn").textContent = r.name;
  const o = getOpts()[r.port] || {}, meta = li.querySelector(".mmeta");
  meta.firstChild.textContent = "Port " + r.port;
  const chip = t => { const c = document.createElement("span"); c.className = "mchip mx"; c.textContent = t; meta.appendChild(c); };
  if (o.https) chip("https");
  if (o.path) chip(o.path);
  const e = li.querySelector(".edit"), d = li.querySelector(".del");
  e.setAttribute("aria-label", `Edit ${r.name}, port ${r.port}`);
  d.setAttribute("aria-label", `Delete ${r.name}, port ${r.port}`);
  e.onclick = () => startEdit(li, r);
  d.onclick = () => deleteApp(r.port, r.name);
  return li;
}
function startEdit(li, r){
  li.className = "mrow editing";
  li.innerHTML = '<input type="text" class="en" aria-label="App name" autocomplete="off"><input type="text" class="ep" inputmode="numeric" aria-label="Port number" autocomplete="off"><input type="text" class="ec" aria-label="Page path (optional)" placeholder="Path, e.g. /web/" autocomplete="off" spellcheck="false"><button type="button" class="save">Save</button><button type="button" class="ghost cancel">Cancel</button><label class="eh"><input type="checkbox" class="ehs"> https</label><p class="hint emsg" role="alert"></p>';
  const en = li.querySelector(".en"), ep = li.querySelector(".ep"), msg = li.querySelector(".emsg");
  en.value = r.name; ep.value = r.port;
  const ec = li.querySelector(".ec"), chk = li.querySelector(".ehs"), o0 = getOpts()[r.port] || {};
  ec.value = o0.path || ""; chk.checked = !!o0.https;
  const cancel = () => li.replaceWith(makeRow(r));
  const save = () => {
    const p = parseInt(ep.value.trim(), 10);
    const err = editApp(r, en.value, ep.value);
    if (err) { msg.textContent = err; return; }
    if (p !== r.port && !appRows().some(x => x.port === r.port)) setAppOpt(r.port, null);
    setAppOpt(p, { path: ec.value, https: chk.checked });
    if (!allShown()) syncFound();
    renderManage();
  };
  li.querySelector(".save").onclick = save;
  li.querySelector(".cancel").onclick = cancel;
  li.addEventListener("keydown", e => { if (e.key === "Enter") save(); else if (e.key === "Escape") cancel(); });
}
// Results on screen follow the app list: apps that are gone drop out, renamed ones take the new name.
// `back` puts entries back after an Undo.
function syncFound(back = []){
  if (!lastIp || (!lastFound.length && !back.length)) return;
  const names = new Map(parsePorts(portsEl.value).map(p => [p.port, p.name]));
  const have = new Set(lastFound.map(f => f.port));
  lastFound = lastFound.concat(back.filter(f => !have.has(f.port))).filter(f => names.has(f.port)).map(f => ({ ...f, name: names.get(f.port) }));
  if (lastFound.length || unkVisible(lastIp).length) render(lastFound, lastIp);
  else { $("list").innerHTML = ""; $("tilebar").hidden = true; }
}
const lineHasPort = (l, p) => { const m = l.trim().match(LINE_RE); return !!m && +m[1] === p; };
// Returns an error message, or null when the edit was applied.
function editApp(r, nameIn, portIn){
  const newName = nameIn.trim().replace(/\s+/g, " ").replace(/ \/ /g, " - ");
  const portText = portIn.trim(), newPort = parseInt(portText, 10);
  if (!newName) return "Enter a name for the app.";
  if (!/^\d+$/.test(portText) || newPort < 1 || newPort > 65535) return "Enter a port number between 1 and 65535.";
  if (newName === r.name && newPort === r.port) { renderManage(); return null; }
  const before = portsEl.value, prevFound = lastFound;
  let lines = before.split("\n");
  const idx = lines.findIndex(l => lineHasPort(l, r.port));
  if (idx < 0) return "That app is no longer in the list.";
  const names = lines[idx].trim().match(LINE_RE)[2].split(" / ").map(x => x.trim()).filter(Boolean);
  if (!names.length) names.push("Web service");
  const at = names.indexOf(r.name);
  if (at < 0) return "That app is no longer in the list.";
  if (newPort === r.port) {
    names[at] = newName;
    lines[idx] = `${r.port} ${names.filter((n, i) => names.indexOf(n) === i).join(" / ")}`;
  } else {
    names.splice(at, 1);
    if (names.length) lines[idx] = `${r.port} ${names.join(" / ")}`;
    else lines = lines.filter(l => !lineHasPort(l, r.port));
    const j = lines.findIndex(l => lineHasPort(l, newPort));
    if (j >= 0) {
      const nn = lines[j].trim().match(LINE_RE)[2].split(" / ").map(x => x.trim()).filter(Boolean);
      if (!nn.includes(newName)) nn.push(newName);
      lines[j] = `${newPort} ${nn.join(" / ")}`;
    } else lines.push(`${newPort} ${newName}`);
  }
  portsEl.value = lines.filter(l => l.trim()).join("\n");
  save("ps5ports2", portsEl.value);
  renderManage();
  const msg = $("manageMsg");
  msg.textContent = `Updated ${newName} (port ${newPort}).`;
  const undo = document.createElement("button");
  undo.type = "button"; undo.className = "ghost"; undo.textContent = "Undo";
  undo.onclick = () => {
    portsEl.value = before; save("ps5ports2", before); renderManage();
    msg.textContent = `Restored ${r.name} (port ${r.port}).`;
    if (allShown()) showAllApps(); else syncFound(prevFound);
  };
  msg.appendChild(undo);
  if (allShown()) showAllApps(); else syncFound();
  return null;
}
function deleteApp(port, name){
  const before = portsEl.value, prevFound = lastFound;
  const lines = before.split("\n");
  const idx = lines.findIndex(l => { const m = l.trim().match(LINE_RE); return m && +m[1] === port; });
  if (idx < 0) return;
  const m = lines[idx].trim().match(LINE_RE);
  const left = m[2].split(" / ").map(x => x.trim()).filter(x => x && x !== name);
  if (left.length) lines[idx] = `${port} ${left.join(" / ")}`;
  else {
    for (let i = lines.length - 1; i >= 0; i--) { const mm = lines[i].trim().match(LINE_RE); if (mm && +mm[1] === port) lines.splice(i, 1); }
  }
  portsEl.value = lines.filter(l => l.trim()).join("\n");
  save("ps5ports2", portsEl.value);
  renderManage();
  const msg = $("manageMsg");
  msg.textContent = `Deleted ${name} (port ${port}).`;
  const undo = document.createElement("button");
  undo.type = "button"; undo.className = "ghost"; undo.textContent = "Undo";
  undo.onclick = () => {
    portsEl.value = before; save("ps5ports2", before); renderManage();
    msg.textContent = `Restored ${name}.`;
    if (allShown()) showAllApps(); else syncFound(prevFound);
  };
  msg.appendChild(undo);
  if (allShown()) showAllApps(); else syncFound();
}
$("reset").onclick = () => {
  const before = portsEl.value, prevFound = lastFound;
  portsEl.value = DEFAULT_PORTS; save("ps5ports2", DEFAULT_PORTS);
  renderManage();
  const msg = $("manageMsg");
  msg.textContent = "List reset to defaults.";
  const undo = document.createElement("button");
  undo.type = "button"; undo.className = "ghost"; undo.textContent = "Undo";
  undo.onclick = () => {
    portsEl.value = before; save("ps5ports2", before); renderManage();
    msg.textContent = "Previous list restored.";
    if (allShown()) showAllApps(); else syncFound(prevFound);
  };
  msg.appendChild(undo);
  if (allShown()) showAllApps(); else syncFound();
};
let resultsStash = false;   // results were tucked away while Manage apps is open
function syncManage(){ $("manageToggle").setAttribute("aria-pressed", String(!$("manageForm").hidden)); }
function syncConn(){ $("connBar").setAttribute("aria-expanded", String(!$("connForm").hidden)); }
const anyPanelOpen = () => !$("manageForm").hidden || !$("connForm").hidden;
// Only one panel (connection manager / manage apps) is open at a time; results are tucked away while one is open.
function openPanel(name){
  $(name === "conn" ? "manageForm" : "connForm").hidden = true;
  if (!$("results").hidden) { $("results").hidden = true; resultsStash = true; }
  $(name === "conn" ? "connForm" : "manageForm").hidden = false;
  syncManage(); syncConn(); syncShowAll();
}
function closePanels(restore){
  $("manageForm").hidden = true; $("connForm").hidden = true;
  if (restore && resultsStash && $("list").childElementCount) {
    $("results").hidden = false;
    if (lastMode === "all") showAllApps();
  }
  resultsStash = false;
  syncManage(); syncConn(); syncShowAll();
}
$("manageToggle").onclick = () => {
  if (!$("manageForm").hidden) { closePanels(true); return; }
  openPanel("manage");
  renderManage();
};
portsEl.addEventListener("input", () => { if (!$("manageForm").hidden) renderManage(); });
$("manageSearch").addEventListener("input", renderManage);
function addApp(){
  const msg = $("addMsg");
  const name = $("addName").value.trim().replace(/\s+/g, " ").replace(/ \/ /g, " - ");
  const portText = $("addPort").value.trim();
  const port = parseInt(portText, 10);
  if (!name) { msg.textContent = "Enter a name for the app."; return; }
  if (!/^\d+$/.test(portText) || port < 1 || port > 65535) { msg.textContent = "Enter a port number between 1 and 65535."; return; }
  const lines = portsEl.value.split("\n");
  let merged = false;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].trim().match(/^(\d{1,5})\s*(.*)$/);
    if (m && +m[1] === port) {
      if (!m[2].split(" / ").includes(name)) lines[i] = `${port} ${m[2] ? m[2] + " / " : ""}${name}`;
      merged = true; break;
    }
  }
  if (!merged) lines.push(`${port} ${name}`);
  portsEl.value = lines.filter(l => l.trim()).join("\n");
  save("ps5ports2", portsEl.value);
  $("addName").value = ""; $("addPort").value = "";
  renderManage();
  msg.textContent = `Added ${name} on port ${port}.`;
  if (allShown()) showAllApps();
  else msg.textContent += " Tap Scan or Show all apps to see it.";
}
$("addBtn").onclick = addApp;
["addName", "addPort"].forEach(id => $(id).addEventListener("keydown", e => { if (e.key === "Enter") addApp(); }));

function showAllApps(){
  stopWake();
  lastMode = "all";
  $("statusline").hidden = false;
  const ip = ipEl.value.trim(), ports = parsePorts(portsEl.value).sort(byName);
  $("results").hidden = false;
  $("list").innerHTML = "";
  $("blocked").hidden = true; $("diagText").textContent = ""; resetTiles(); setState("");
  if (!validIp(ip) || !ports.length) {
    $("actions").hidden = true; $("popupHint").hidden = true;
    showNotice(!validIp(ip) ? ipNotice(ip) : noPortsNotice());
    lastMode = ""; syncShowAll();
    return;
  }
  save("ps5ip", ip); save("ps5ports2", portsEl.value); resultsIp = ip;
  render(ports, ip);
  checkAllTiles(ports, ip);
  $("actions").hidden = false; $("popupHint").hidden = false;
  syncShowAll();
  $("status").textContent = `Showing all ${ports.length} apps for ${ip} without checking them. Open the ones you have running. A green dot means the app is active.`;
  $("statusline").hidden = true;
}
const allShown = () => lastMode === "all" && !$("results").hidden;
function syncShowAll(){ $("showAll").setAttribute("aria-pressed", String(allShown())); syncIpButtons(); }
$("showAll").onclick = () => {
  if (anyPanelOpen()) closePanels(false);
  if (allShown()) {
    resetTiles(); showHome();
  } else showAllApps();
  syncShowAll();
};

ipEl.addEventListener("keydown", e => { if (e.key === "Enter") $("scan").click(); });

const boxes = () => [...document.querySelectorAll("#list input[type=checkbox]")];
$("selAll").onclick = () => boxes().forEach(b => b.checked = true);
$("selNone").onclick = () => boxes().forEach(b => b.checked = false);
$("openSel").onclick = () => {
  const picked = boxes().filter(b => b.checked).map(b => {
    const t = b.closest(".tile");
    return { url: b.dataset.url, name: t.querySelector(".name").textContent, label: t.querySelector(".name").textContent + " (" + t.querySelector(".port").textContent.toLowerCase() + ")" };
  });
  if (!picked.length) { $("status").textContent = "Select at least one tile first."; return; }
  if (NATIVE) {
    // Android only lets an app start browser tabs while it is still in front, so send them all in one go.
    if (typeof Android.openUrls === "function") Android.openUrls(JSON.stringify(picked.map(it => it.url)));
    else picked.forEach((it, i) => setTimeout(() => Android.openUrl(it.url), i * 500));
    $("blocked").hidden = true; return;
  }
  const blocked = [];
  for (const it of picked) {
    // No "noopener" feature here: it makes window.open return null, hiding whether the tab was blocked.
    const w = window.open(it.url, "_blank");
    if (w) { try { w.opener = null; } catch (e) {} } else blocked.push(it);
  }
  const box = $("blocked");
  if (!blocked.length) { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = '<p></p><div class="btns"></div>';
  box.querySelector("p").textContent = `Your browser blocked ${blocked.length} ${blocked.length === 1 ? "tab" : "tabs"}. Tap to open ${blocked.length === 1 ? "it" : "each"}:`;
  const btns = box.querySelector(".btns");
  for (const it of blocked) {
    const a = document.createElement("a");
    a.className = "open"; a.target = "_blank"; a.rel = "noopener"; a.href = it.url; a.textContent = "Open " + it.label;
    a.addEventListener("click", () => { setTimeout(() => { a.remove(); if (!btns.children.length) box.hidden = true; }, 0); });
    btns.appendChild(a);
  }
};

$("openApp").onclick = () => {
  const picked = boxes().filter(b => b.checked).map(b => ({ url: b.dataset.url, label: b.closest(".tile").querySelector(".name").textContent }));
  if (!picked.length) { $("status").textContent = "Select at least one tile first."; return; }
  $("blocked").hidden = true;
  Android.openTabs(JSON.stringify(picked));
};

// A tile's own Open button opens that app inside the Android app (as a tab), not in the browser.
$("list").addEventListener("click", e => {
  const a = e.target.closest("a.open");
  if (!a || !NATIVE_TABS) return;
  e.preventDefault();
  Android.openTabs(JSON.stringify([{ url: a.href, label: a.closest(".tile").classList.contains("unk") ? "Port " + a.dataset.port : a.closest(".tile").querySelector(".name").textContent }]));
});

$("sidePins").addEventListener("click", e => {
  const a = e.target.closest("a.pinl");
  if (!a || !NATIVE_TABS) return;
  e.preventDefault();
  Android.openTabs(JSON.stringify([{ url: a.href, label: a.querySelector(".t span").textContent }]));
});

