// ---- sound (synthesized, no files) ----
const sfx = (() => {
  let ac = null, muted = load("ps5mute", "0") === "1";
  const get = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "playback" }); } catch (e) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e2) {} } } return ac; };
  const ready = () => { const a = get(); if (!a || muted) return null; if (a.state === "suspended") a.resume().catch(() => {}); return a; };
  function note(a, f, t, dur, o = {}) {
    const osc = a.createOscillator(), g = a.createGain(), T = a.currentTime + t;
    osc.type = o.type || "sine"; osc.frequency.value = f;
    g.gain.setValueAtTime(0, T);
    g.gain.linearRampToValueAtTime(o.vol || 0.06, T + (o.attack || 0.01));
    g.gain.setTargetAtTime(0, T + (o.attack || 0.01), dur / 5);   // smooth tail that ends at true silence
    g.gain.setValueAtTime(0, T + dur);
    osc.connect(g).connect(o.dest || a.destination);
    osc.start(T); osc.stop(T + dur + 0.1);
  }
  return {
    get muted(){ return muted; },
    setMuted(v){ muted = v; save("ps5mute", v ? "1" : "0"); },
    running(){ const a = get(); return !!a && a.state === "running"; },
    async startup(){
      const a = get(); if (!a || muted) return;
      try { await a.resume(); } catch (e) {}
      const t0 = a.currentTime + 0.25;   // start a little ahead so the first audio buffers are ready
      const master = a.createGain();
      master.gain.setValueAtTime(0, t0);
      master.gain.linearRampToValueAtTime(0.8, t0 + 0.4);
      master.gain.setValueAtTime(0.8, t0 + 3.6);
      master.gain.linearRampToValueAtTime(0, t0 + 4.4);
      master.connect(a.destination);
      const lp = a.createBiquadFilter(); lp.type = "lowpass";
      lp.frequency.setValueAtTime(300, t0);
      lp.frequency.exponentialRampToValueAtTime(3200, t0 + 2.2);
      lp.connect(master);
      [130.8, 196, 261.6, 329.6, 392].forEach((f, i) =>
        note(a, f, 0.25 + i * 0.12, 4, { type: i % 2 ? "sine" : "triangle", vol: 0.05, attack: 1.4, dest: lp }));
      [1046.5, 1318.5, 1568].forEach((f, i) => note(a, f, 2.15 + i * 0.22, 1.8, { vol: 0.03, attack: 0.03, dest: master }));
    },
    found(){ const a = ready(); if (a) note(a, 880, 0, 0.14, { vol: 0.05 }); },
    pick(){ const a = ready(); if (a) note(a, 640, 0, 0.08, { vol: 0.05 }); },
    done(){ const a = ready(); if (a) [523.3, 659.3, 784, 1046.5].forEach((f, i) => note(a, f, i * 0.09, 1.1, { vol: 0.05, attack: 0.015 })); }
  };
})();

function setSoundUi(){
  const on = !sfx.muted;
  $("soundLabel").textContent = "Sound";
  $("soundIcon").innerHTML = on
    ? '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'
    : '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/>';
  $("sound").setAttribute("aria-label", on ? "Turn sound off" : "Turn sound on");
}
setSoundUi();
$("sound").onclick = () => { sfx.setMuted(!sfx.muted); setSoundUi(); if (!sfx.muted) sfx.pick(); };
$("list").addEventListener("change", e => { if (e.target.matches("input[type=checkbox]")) sfx.pick(); });

// ---- scan-complete celebration ----
function celebrate(){
  const res = $("results");
  res.classList.remove("done"); void res.offsetWidth; res.classList.add("done");
  setTimeout(() => res.classList.remove("done"), 1400);
  document.querySelectorAll("#list .tile").forEach((t, i) => {
    t.style.setProperty("--i", i);
    t.classList.add("celebrate");
    t.addEventListener("animationend", () => t.classList.remove("celebrate"), { once: true });
  });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const line = $("statusline");
  for (let i = 0; i < 10; i++) {
    const el = document.createElement("span");
    el.className = "p";
    el.innerHTML = SYMBOLS[i % 4].svg;
    el.style.setProperty("--dx", (Math.random() * 260 - 60) + "px");
    el.style.setProperty("--dy", (-(Math.random() * 90 + 30)) + "px");
    el.style.setProperty("--r", (Math.random() * 360 - 180) + "deg");
    el.style.animationDelay = (i * 40) + "ms";
    line.appendChild(el);
    setTimeout(() => el.remove(), 1500);
  }
}

// ---- theme toggle ----
const ICON_SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
const ICON_MOON = '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>';
function applyTheme(t){
  document.documentElement.dataset.theme = t;
  const light = t === "light";
  $("themeLabel").textContent = light ? "Dark" : "Light";
  $("themeIcon").innerHTML = light ? ICON_MOON : ICON_SUN;
  $("theme").setAttribute("aria-label", light ? "Switch to dark console theme" : "Switch to light console theme");
  // Let the Android app theme its tab screen and system bars to match.
  try { if (typeof Android !== "undefined" && typeof Android.setTheme === "function") Android.setTheme(t); } catch (e) {}
}
applyTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
$("theme").onclick = () => {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  applyTheme(next); save("ps5theme", next);
};

// ---- startup animation + sound ----
(function(){
  const boot = $("boot");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let finished = false, played = false;
  // The Android app hides its "N tabs open" pill while the intro plays.
  const intro = on => { try { if (window.Android && typeof Android.introActive === "function") Android.introActive(on); } catch (e) {} };
  if (SET.intro === "daily") {
    const today = new Date().toDateString();
    if (load("ps5introday", "") === today) { boot.remove(); document.body.classList.add("ready"); intro(false); return; }
    save("ps5introday", today);
  }
  intro(true);
  function playStartup(){ if (played || sfx.muted) return; played = true; sfx.startup(); }
  function finish(){
    if (finished) return; finished = true;
    document.body.classList.add("ready");
    boot.classList.add("out");
    setTimeout(() => boot.remove(), 1000);
    intro(false);
  }
  if (reduce) { boot.remove(); document.body.classList.add("ready"); intro(false); return; }
  // Browsers usually block audio until the first tap or key press.
  if (sfx.running()) playStartup();
  else if (!sfx.muted) boot.querySelector(".boot-skip").textContent = "Tap for sound";
  function gesture(){ if (!finished) playStartup(); finish(); }
  boot.addEventListener("pointerdown", gesture);
  addEventListener("keydown", gesture, { once: true });
  setTimeout(finish, 4200);
})();



