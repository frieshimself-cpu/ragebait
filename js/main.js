/* ==========================================================================
   $CVIRUS: UI engine
   ========================================================================== */
(function () {
  "use strict";

  const CFG = window.CVIRUS_CONFIG || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const pad = (n, l = 2) => String(n).padStart(l, "0");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const TICKER = (CFG.ticker || "CVIRUS").toUpperCase();
  const DOSE = Number(CFG.dose) || 1;

  /* ==========================================================================
     TOAST + FLASH
     ========================================================================== */
  const toastEl = $("#toast");
  let toastT;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("is-on");
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove("is-on"), 2200);
  }
  function flash(x, y) {
    const f = document.createElement("div");
    f.className = "flash";
    f.style.setProperty("--fx", x + "px");
    f.style.setProperty("--fy", y + "px");
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 800);
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch {}
      ta.remove(); return ok;
    }
  }

  /* ==========================================================================
     BOOT SEQUENCE
     ========================================================================== */
  const bootLines = [
    ["dim", "[BIOS] CV-LAB containment firmware v6.6.6"],
    ["", "> mounting /dev/petri0 ........................ OK"],
    ["", "> loading genome: cvirus.fasta ................ OK"],
    ["", "> sequencing capsid proteins .................. OK"],
    ["", "> connecting to solana mainnet ................ OK"],
    ["", "> indexing pump.fun launches .................. OK"],
    ["err", "! WARNING: containment protocol not responding"],
    ["", "> patient_zero.wallet ......................... ARMED"],
    ["", "> dose_per_host = $" + DOSE.toFixed(2) + " ..................... SET"],
    ["err", "! CONTAINMENT FAILED. RELEASING SPECIMEN."],
  ];
  function runBoot() {
    const boot = $("#boot"), log = $("#bootLog"), bar = $("#bootBar"), pct = $("#bootPct");
    const skip = reduce || sessionStorage.getItem("cv_booted");
    if (skip) { finish(); return; }
    let i = 0, p = 0;
    const lineT = setInterval(() => {
      if (i < bootLines.length) {
        const [cls, txt] = bootLines[i++];
        const span = document.createElement("div");
        if (cls) span.className = cls;
        span.textContent = txt;
        log.appendChild(span);
        log.scrollTop = log.scrollHeight;
      }
    }, 140);
    const pctT = setInterval(() => {
      p = Math.min(100, p + rand(2, 7));
      bar.style.width = p + "%";
      pct.textContent = Math.floor(p);
      if (p >= 100) { clearInterval(pctT); clearInterval(lineT); setTimeout(finish, 350); }
    }, 55);
    boot.addEventListener("click", () => { clearInterval(pctT); clearInterval(lineT); finish(); });
    function finish() {
      sessionStorage.setItem("cv_booted", "1");
      boot.classList.add("is-done");
      document.body.classList.remove("is-booting");
      setTimeout(() => boot.remove(), 1100);
      startHeroType();
      $(".hero__title").classList.add("is-glitching");
      setTimeout(() => $(".hero__title").classList.remove("is-glitching"), 900);
    }
  }

  /* ==========================================================================
     CONFIG → DOM (links, CA, dev wallet)
     ========================================================================== */
  function short(addr) { return addr.length > 16 ? addr.slice(0, 6) + "…" + addr.slice(-6) : addr; }
  function wireLinks() {
    const ca = (CFG.contractAddress || "").trim();
    $$("[data-ca]").forEach((el) => { el.textContent = ca || "INCUBATING… CA DROPS AT LAUNCH"; el.title = ca; });

    const setLink = (sel, url, fallback) => {
      $$(sel).forEach((a) => {
        const u = url || fallback;
        if (u) { a.href = u; a.classList.remove("is-disabled"); }
        else {
          a.href = "#";
          a.addEventListener("click", (e) => { e.preventDefault(); toast("LINK DROPS AT LAUNCH"); });
          a.removeAttribute("target");
        }
      });
    };
    setLink("[data-buy]", CFG.buyUrl, ca ? `https://pump.fun/coin/${ca}` : "");
    setLink("[data-x]", CFG.xUrl, CFG.xHandle ? `https://x.com/${CFG.xHandle}` : "");
    setLink("[data-tg]", CFG.telegramUrl, "");
    setLink("[data-dexs]", ca ? `https://dexscreener.com/solana/${ca}` : "", "");

    const dev = (CFG.devWallet || "").trim();
    $$("[data-dev]").forEach((a) => {
      if (dev) { a.textContent = dev; a.href = `https://solscan.io/account/${dev}`; }
      else { a.textContent = "ISOLATING… WALLET GOES PUBLIC AT LAUNCH"; a.removeAttribute("href"); }
    });
    $$("[data-cfg]").forEach((el) => {
      const k = el.dataset.cfg;
      if (CFG[k] != null && CFG[k] !== "") el.textContent = CFG[k];
    });

    $$("[data-copy-ca]").forEach((b) => b.addEventListener("click", async (e) => {
      if (!ca) { toast("CA DROPS AT LAUNCH"); return; }
      if (await copyText(ca)) { toast("CA COPIED. YOU'RE A CARRIER NOW."); flash(e.clientX, e.clientY); }
    }));
  }

  /* ==========================================================================
     LIVE MARKET DATA (DexScreener, only when a CA is set)
     ========================================================================== */
  function fmtUsd(n) {
    if (n == null || isNaN(n)) return "--";
    n = Number(n);
    if (n >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
    if (n >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
    if (n >= 1e3) return "$" + (n / 1e3).toFixed(1) + "K";
    if (n >= 1) return "$" + n.toFixed(2);
    const s = n.toFixed(12).replace(/0+$/, "");
    const m = s.match(/^0\.(0*)(\d{1,4})/);
    if (m && m[1].length >= 4) return `$0.0(${m[1].length})${m[2]}`;
    return "$" + n.toPrecision(4);
  }
  async function liveData() {
    const ca = (CFG.contractAddress || "").trim();
    if (!ca) return;
    try {
      const r = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(ca)}`);
      if (!r.ok) throw 0;
      const j = await r.json();
      const pairs = (j.pairs || []).filter((p) => p.chainId === "solana");
      if (!pairs.length) return;
      const p = pairs.sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0];
      const set = (k, v, cls) => $$(`[data-live="${k}"]`).forEach((el) => { el.textContent = v; el.className = cls || ""; });
      set("price", fmtUsd(p.priceUsd));
      set("mcap", fmtUsd(p.marketCap || p.fdv));
      set("vol", fmtUsd(p.volume?.h24));
      const ch = p.priceChange?.h24;
      set("change", ch == null ? "--" : (ch > 0 ? "+" : "") + Number(ch).toFixed(1) + "%", ch >= 0 ? "up" : "down");
      const tag = $("#liveTag"); tag.textContent = "LIVE"; tag.classList.add("is-live");
    } catch { /* stay quiet, keep placeholders */ }
  }

  /* ==========================================================================
     CURSOR + MAGNETIC
     ========================================================================== */
  function cursor() {
    const c = $("#cursor"), d = $("#cursorDot");
    if (!c || window.matchMedia("(pointer: coarse)").matches) return;
    let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y;
    addEventListener("pointermove", (e) => { x = e.clientX; y = e.clientY; d.style.transform = `translate(${x}px,${y}px)`; });
    (function tick() { cx += (x - cx) * 0.18; cy += (y - cy) * 0.18; c.style.transform = `translate(${cx}px,${cy}px)`; requestAnimationFrame(tick); })();
    document.addEventListener("pointerover", (e) => { if (e.target.closest("a,button,summary,input,[data-tilt]")) c.classList.add("is-hover"); });
    document.addEventListener("pointerout", (e) => { if (e.target.closest("a,button,summary,input,[data-tilt]")) c.classList.remove("is-hover"); });

    $$("[data-magnetic]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const mx = e.clientX - r.left - r.width / 2, my = e.clientY - r.top - r.height / 2;
        el.style.transform = `translate(${mx * 0.25}px, ${my * 0.35}px)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
  }

  /* ==========================================================================
     TEXT SCRAMBLE
     ========================================================================== */
  const GLYPHS = "!<>-_\\/[]{}—=+*^?#☣01ACGT";
  function scramble(el, final, dur = 900) {
    if (el._scr) cancelAnimationFrame(el._scr);
    final = final ?? el.dataset.final ?? el.textContent;
    el.dataset.final = final;
    const start = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - start) / dur);
      let out = "";
      for (let i = 0; i < final.length; i++) {
        const ch = final[i];
        if (ch === " " || i / final.length < p) out += ch;
        else out += GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      el.textContent = out;
      if (p < 1) el._scr = requestAnimationFrame(step);
    };
    el._scr = requestAnimationFrame(step);
  }
  function scrambles() {
    $$("[data-scramble]").forEach((el) => el.addEventListener("pointerenter", () => scramble(el, null, 500)));
  }

  /* ==========================================================================
     HERO TYPEWRITER
     ========================================================================== */
  const HERO_LINES = [
    "patient zero is on pump.fun.",
    "$1 in. call-out out. $CVIRUS left behind.",
    "your favourite chart is a host.",
    "no vaccine. no cure. just spread.",
    "every holder is a carrier.",
  ];
  let heroTyping = false;
  function startHeroType() {
    if (heroTyping) return; heroTyping = true;
    const el = $("#heroType");
    let li = 0, ci = 0, del = false;
    (function tick() {
      const line = HERO_LINES[li];
      if (!del) {
        ci++; el.textContent = "> " + line.slice(0, ci);
        if (ci >= line.length) { del = true; return setTimeout(tick, 2200); }
        setTimeout(tick, rand(28, 70));
      } else {
        ci -= 2; el.textContent = "> " + line.slice(0, Math.max(0, ci));
        if (ci <= 0) { del = false; li = (li + 1) % HERO_LINES.length; return setTimeout(tick, 300); }
        setTimeout(tick, 16);
      }
    })();
  }

  /* ==========================================================================
     NAV, CLOCK, SCROLL
     ========================================================================== */
  function nav() {
    const navEl = $("#nav");
    $("#burger").addEventListener("click", () => navEl.classList.toggle("is-open"));
    $$("#navLinks a").forEach((a) => a.addEventListener("click", () => navEl.classList.remove("is-open")));

    const bar = $("#scrollBar"), grid = $(".fx-grid");
    const sections = $$("main section[id]");
    const links = new Map($$("#navLinks a").map((a) => [a.getAttribute("href").slice(1), a]));
    function onScroll() {
      const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
      navEl.classList.toggle("is-scrolled", y > 30);
      bar.style.width = (h > 0 ? (y / h) * 100 : 0) + "%";
      grid.style.setProperty("--grid-y", (y * 0.25 % 60) + "px");
      let cur = null;
      for (const s of sections) if (s.getBoundingClientRect().top < innerHeight * 0.4) cur = s.id;
      links.forEach((a, id) => a.classList.toggle("is-active", id === cur));
    }
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const clock = $("#navClock"), coords = $("#hudCoords"), up = $("#uptime");
    const t0 = Date.now();
    let lat = 37.7749, lng = -122.4194;
    setInterval(() => {
      const d = new Date();
      clock.textContent = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
      lat += rand(-0.01, 0.01); lng += rand(-0.01, 0.01);
      coords.textContent = `LAT ${lat.toFixed(4)} / LNG ${lng.toFixed(4)} // TRACKING HOST`;
      const s = ((Date.now() - t0) / 1000) | 0;
      up.textContent = `${pad((s / 3600) | 0)}:${pad(((s / 60) | 0) % 60)}:${pad(s % 60)}`;
    }, 1000);
    $("#year").textContent = new Date().getFullYear();

    addEventListener("pointermove", (e) => {
      const x = (e.clientX / innerWidth - 0.5) * 2;
      $("#r0Live").textContent = (13.37 + x * 4).toFixed(2) + " → ∞";
    });
  }

  /* ==========================================================================
     REVEAL ON VIEW
     ========================================================================== */
  function reveals() {
    const io = new IntersectionObserver((ents) => {
      ents.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        const sibs = $$(".reveal", el.parentElement);
        const idx = Math.max(0, sibs.indexOf(el));
        el.style.transitionDelay = Math.min(idx * 0.08, 0.4) + "s";
        el.classList.add("is-in");
        $$("[data-scramble-on-view]", el).forEach((t) => scramble(t, null, 1100));
        io.unobserve(el);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    $$(".reveal").forEach((el) => io.observe(el));
  }

  /* ==========================================================================
     MARQUEE (duplicate track for seamless loop)
     ========================================================================== */
  function marquees() {
    $$("[data-marquee]").forEach((t) => { t.innerHTML += t.innerHTML + t.innerHTML + t.innerHTML; });
  }

  /* ==========================================================================
     PROTOCOL CYCLE
     ========================================================================== */
  function cycle() {
    const ticks = $("#cycleTicks");
    let svg = "";
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2, r1 = i % 6 === 0 ? 232 : 236, r2 = 244;
      svg += `<line x1="${250 + Math.cos(a) * r1}" y1="${250 + Math.sin(a) * r1}" x2="${250 + Math.cos(a) * r2}" y2="${250 + Math.sin(a) * r2}"/>`;
    }
    ticks.innerHTML = svg;

    const names = ["01 SCAN", "02 INJECT", "03 CALL OUT", "04 SPREAD"];
    const prog = $("#cycleProg"), stage = $("#cycleStage");
    const nodes = $$(".cycle__node"), steps = $$(".step");
    const LEN = 2 * Math.PI * 200;
    let cur = 0, t = 0, paused = false, visible = false;

    function set(i) {
      cur = i;
      nodes.forEach((n, k) => n.classList.toggle("is-active", k === i));
      steps.forEach((s, k) => s.classList.toggle("is-active", k === i));
      scramble(stage, names[i], 500);
    }
    nodes.forEach((n) => n.addEventListener("click", () => { t = +n.dataset.step; set(+n.dataset.step); }));
    steps.forEach((s) => {
      s.addEventListener("pointerenter", () => { paused = true; t = +s.dataset.step; set(+s.dataset.step); });
      s.addEventListener("pointerleave", () => { paused = false; });
    });
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe($("#cycle"));

    let last = performance.now();
    (function loop(now) {
      requestAnimationFrame(loop);
      const dt = (now - last) / 1000; last = now;
      if (!visible) return;
      if (!paused) t = (t + dt / 2.6) % 4;
      const i = Math.floor(t);
      if (i !== cur) set(i);
      prog.style.strokeDashoffset = LEN - LEN * (t / 4);
    })(last);
  }

  /* ==========================================================================
     INFECTION DATA (real config or labelled simulation)
     ========================================================================== */
  const P1 = ["PEPE", "WIF", "BONK", "CAT", "DOG", "MOON", "FROG", "GROK", "CHAD", "NPC", "BABY", "GIGA", "MEGA", "SIGMA", "TURBO", "BASED", "HAWK", "SHIB", "POPCAT", "GOAT", "PNUT", "MOODENG", "FWOG", "RETARDIO", "SKIBIDI", "RIZZ", "TRUMP", "ELON", "AI", "BRETT"];
  const P2 = ["", "", "INU", "HAT", "2", "AI", "COIN", "DAD", "KING", "X", "69", "420", "ONSOL", "WIFHAT", "ZILLA", "GPT", "CEO", "MAXI"];
  const NAMES = { PEPE: "Pepe", WIF: "dogwifhat", BONK: "Bonk", CAT: "Cat", DOG: "Doge", MOON: "Moon", FROG: "Frog", GROK: "Grok", CHAD: "Chad", NPC: "NPC" };
  function fakeHost() {
    const a = pick(P1), b = pick(P2);
    const tk = (a + b).slice(0, 10);
    const name = (NAMES[a] || a.charAt(0) + a.slice(1).toLowerCase()) + (b ? " " + b.charAt(0) + b.slice(1).toLowerCase() : "");
    return { ticker: tk, name, usd: DOSE, time: new Date().toISOString(), sim: true };
  }

  const REAL = Array.isArray(CFG.infections) && CFG.infections.length > 0;
  const infections = [];
  const listeners = [];
  function onInfect(fn) { listeners.push(fn); }
  function addInfection(inf, quiet) {
    infections.push(inf);
    listeners.forEach((fn) => fn(inf, quiet));
  }

  function startData() {
    const badge = $("#modeBadge");
    if (REAL) {
      badge.textContent = "LIVE FROM PATIENT ZERO";
      badge.classList.add("is-live");
      const sorted = CFG.infections.slice().sort((a, b) => new Date(a.time || 0) - new Date(b.time || 0));
      sorted.forEach((inf) => addInfection({ usd: DOSE, ...inf, ticker: String(inf.ticker || "???").replace(/^\$/, "").toUpperCase() }, true));
    } else {
      badge.textContent = "SIMULATION // REAL LOG STARTS AT LAUNCH";
      let at = Date.now() - 14 * 90 * 1000;
      for (let i = 0; i < 14; i++) {
        const h = fakeHost();
        at += rand(40, 120) * 1000;
        h.time = new Date(Math.min(at, Date.now())).toISOString();
        addInfection(h, true);
      }
      const loop = () => { addInfection(fakeHost(), false); setTimeout(loop, rand(2600, 5200)); };
      setTimeout(loop, 2500);
    }
  }

  /* ---------- terminal ---------- */
  function terminal() {
    const term = $("#term");
    const MAX = 40;
    function ts(d) { d = new Date(d); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`; }
    function line(html) {
      const el = document.createElement("div");
      el.className = "ln"; el.innerHTML = html;
      term.appendChild(el);
      while (term.children.length > MAX) term.firstChild.remove();
    }
    line(`<span class="t">[--:--:--]</span> <span class="ok">patient_zero</span> online. dose=$${DOSE.toFixed(2)} mode=${REAL ? "LIVE" : "SIMULATION"}`);
    let queue = Promise.resolve();
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    onInfect((inf, quiet) => {
      const tk = esc(inf.ticker), t = ts(inf.time || Date.now());
      const proof = inf.tx ? ` <a class="ok" href="${esc(inf.tx)}" target="_blank" rel="noopener">tx↗</a>` : "";
      const post = inf.post ? ` <a class="ok" href="${esc(inf.post)}" target="_blank" rel="noopener">post↗</a>` : "";
      if (quiet) {
        line(`<span class="t">[${t}]</span> <span class="bad">INFECTED</span> <span class="hl">$${tk}</span> <span class="t">dose $${Number(inf.usd || DOSE).toFixed(2)}</span>${proof}${post}`);
        return;
      }
      queue = queue.then(async () => {
        line(`<span class="t">[${t}]</span> <span class="warn">scan</span> host detected: <span class="hl">$${tk}</span>`);
        await wait(380);
        line(`<span class="t">[${t}]</span> <span class="ok">inject</span> buying $${Number(inf.usd || DOSE).toFixed(2)} of $${tk} ...${inf.sim ? " <span class='t'>(sim)</span>" : ""}`);
        await wait(420);
        line(`<span class="t">[${t}]</span> <span class="ok">broadcast</span> "$${tk}, you've been infected. $${TICKER}"`);
        await wait(300);
        line(`<span class="t">[${t}]</span> <span class="bad">INFECTED</span> <span class="hl">$${tk}</span> → host #${infections.indexOf(inf) + 1}${proof}${post}`);
      });
    });
  }

  /* ---------- stats + sparks ---------- */
  function stats() {
    const hostsEl = $("#statHosts"), doseEl = $("#statDose"), callsEl = $("#statCalls");
    const series = { hosts: [], dose: [], calls: [] };
    let shown = { h: 0, d: 0, c: 0 };
    function animateTo(el, key, to, fmt) {
      const from = shown[key]; shown[key] = to;
      const st = performance.now();
      (function s(now) {
        const p = Math.min(1, (now - st) / 700);
        const e = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(from + (to - from) * e);
        if (p < 1) requestAnimationFrame(s);
      })(st);
    }
    const fmtI = (v) => Math.round(v).toLocaleString();
    onInfect(() => {
      const n = infections.length;
      const d = infections.reduce((s, i) => s + Number(i.usd || DOSE), 0);
      animateTo(hostsEl, "h", n, fmtI);
      animateTo(doseEl, "d", d, (v) => v.toFixed(2));
      animateTo(callsEl, "c", n, fmtI);
      series.hosts.push(n); series.dose.push(d); series.calls.push(n + Math.random() * 0.4);
      Object.values(series).forEach((s) => { if (s.length > 40) s.shift(); });
      drawSparks();
    });
    function drawSparks() {
      $$("[data-spark]").forEach((c) => {
        const s = series[c.dataset.spark]; if (!s.length) return;
        const w = c.clientWidth, h = c.clientHeight;
        if (!w) return;
        c.width = w * DPR; c.height = h * DPR;
        const x = c.getContext("2d"); x.setTransform(DPR, 0, 0, DPR, 0, 0);
        const min = Math.min(...s), max = Math.max(...s), rng = max - min || 1;
        const pts = s.map((v, i) => [(i / Math.max(1, s.length - 1)) * w, h - 3 - ((v - min) / rng) * (h - 6)]);
        const g = x.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "rgba(157,255,60,.35)"); g.addColorStop(1, "rgba(157,255,60,0)");
        x.beginPath(); x.moveTo(0, h); pts.forEach((p) => x.lineTo(p[0], p[1])); x.lineTo(w, h); x.fillStyle = g; x.fill();
        x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
        x.strokeStyle = "#9dff3c"; x.lineWidth = 1.5; x.stroke();
        const l = pts[pts.length - 1]; x.fillStyle = "#fff"; x.beginPath(); x.arc(l[0], l[1], 2.5, 0, 7); x.fill();
      });
    }
    addEventListener("resize", drawSparks);
  }

  /* ---------- host table ---------- */
  function hostTable() {
    const body = $("#hostsBody"), count = $("#hostsCount");
    const fmtT = (d) => { d = new Date(d); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`; };
    onInfect((inf) => {
      const row = document.createElement("div");
      row.className = "hosts__row";
      const proof = [];
      if (inf.tx) proof.push(`<a href="${esc(inf.tx)}" target="_blank" rel="noopener">TX ↗</a>`);
      if (inf.post) proof.push(`<a href="${esc(inf.post)}" target="_blank" rel="noopener">CALL-OUT ↗</a>`);
      if (inf.ca) proof.push(`<a href="https://pump.fun/coin/${esc(inf.ca)}" target="_blank" rel="noopener">HOST ↗</a>`);
      row.innerHTML = `
        <span>${fmtT(inf.time || Date.now())}</span>
        <span><span class="tk">$${esc(inf.ticker)}</span>${inf.name ? `<span class="nm">${esc(inf.name)}</span>` : ""}</span>
        <span>$${Number(inf.usd || DOSE).toFixed(2)}</span>
        <span class="st">${inf.sim ? "SIMULATED" : "INFECTED"}</span>
        <span class="pf">${proof.length ? proof.join("") : `<span class="na">${inf.sim ? "demo data" : "pending"}</span>`}</span>`;
      body.prepend(row);
      while (body.children.length > 60) body.lastChild.remove();
      count.textContent = `${infections.length} RECORDS`;
    });
  }

  /* ---------- transmission graph ---------- */
  function graph() {
    const cv = $("#graphCanvas"), tip = $("#graphTip");
    const ctx = cv.getContext("2d");
    const S = window.CV_SPRITES;
    let W, H, CX, CY, visible = false;
    const nodes = [];
    const pulses = [];
    let mouse = null;

    function resize() {
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * DPR; cv.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      CX = W / 2; CY = H / 2 - 10;
    }
    resize();
    addEventListener("resize", resize);
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(cv);
    cv.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; });
    cv.addEventListener("pointerleave", () => { mouse = null; tip.classList.remove("is-on"); });

    onInfect((inf, quiet) => {
      const i = nodes.length;
      const ang = i * 2.39996 + rand(-0.15, 0.15);
      const dist = 0.28 + Math.min(0.62, Math.sqrt(i + 1) * 0.085) + rand(-0.03, 0.03);
      // occasionally chain off an existing host (secondary spread)
      const parent = i > 4 && Math.random() < 0.3 ? nodes[(Math.random() * i) | 0] : null;
      const n = { inf, ang, dist, parent, born: quiet ? -10 : 0, ph: Math.random() * 6.28, x: CX, y: CY };
      nodes.push(n);
      if (nodes.length > 70) nodes.shift();
      if (!quiet) pulses.push({ n, t: 0 });
    });

    let t = 0, last = performance.now();
    (function loop(now) {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!visible) return;
      t += dt;
      ctx.clearRect(0, 0, W, H);

      // radar sweep
      const maxR = Math.hypot(W, H) / 2;
      ctx.save(); ctx.translate(CX, CY);
      for (let r = 60; r < maxR; r += 60) {
        ctx.strokeStyle = "rgba(157,255,60,0.06)";
        ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
      }
      const sw = (t * 0.9) % (Math.PI * 2);
      const g = ctx.createConicGradient ? ctx.createConicGradient(sw - 0.6, 0, 0) : null;
      if (g) {
        g.addColorStop(0, "rgba(157,255,60,0)"); g.addColorStop(0.09, "rgba(157,255,60,0.14)"); g.addColorStop(0.1, "rgba(157,255,60,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, maxR, 0, 7); ctx.fill();
      }
      ctx.restore();

      const R = Math.min(W, H) / 2 - 30;
      let hover = null;
      for (const n of nodes) {
        n.born += dt;
        const wob = Math.sin(t * 0.8 + n.ph) * 0.015;
        const tx = CX + Math.cos(n.ang + t * 0.02) * (n.dist + wob) * R * (W / Math.min(W, H)) * 0.9;
        const ty = CY + Math.sin(n.ang + t * 0.02) * (n.dist + wob) * R;
        n.x += (tx - n.x) * 0.08; n.y += (ty - n.y) * 0.08;
        if (mouse && Math.hypot(mouse.x - n.x, mouse.y - n.y) < 12) hover = n;
      }

      // edges
      ctx.lineWidth = 1;
      for (const n of nodes) {
        const fx = n.parent && nodes.includes(n.parent) ? n.parent.x : CX;
        const fy = n.parent && nodes.includes(n.parent) ? n.parent.y : CY;
        const fresh = Math.max(0, 1 - n.born / 3);
        ctx.strokeStyle = fresh > 0 ? `rgba(255,42,77,${0.25 + fresh * 0.6})` : (n === hover ? "rgba(157,255,60,0.7)" : "rgba(157,255,60,0.14)");
        ctx.beginPath();
        const mx = (fx + n.x) / 2 + (n.y - fy) * 0.12, my = (fy + n.y) / 2 - (n.x - fx) * 0.12;
        ctx.moveTo(fx, fy); ctx.quadraticCurveTo(mx, my, n.x, n.y); ctx.stroke();
        // ambient packet
        const k = ((t * 0.35 + n.ph) % 1);
        const px = (1 - k) * (1 - k) * fx + 2 * (1 - k) * k * mx + k * k * n.x;
        const py = (1 - k) * (1 - k) * fy + 2 * (1 - k) * k * my + k * k * n.y;
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.6;
        ctx.drawImage(S.G, px - 4, py - 4, 8, 8);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }

      // pulses (new infection rings)
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i]; p.t += dt;
        if (p.t > 1.6) { pulses.splice(i, 1); continue; }
        ctx.strokeStyle = `rgba(255,42,77,${1 - p.t / 1.6})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.n.x, p.n.y, 6 + p.t * 40, 0, 7); ctx.stroke();
      }

      // nodes
      ctx.globalCompositeOperation = "lighter";
      for (const n of nodes) {
        const fresh = Math.max(0, 1 - n.born / 3);
        const s = 10 + fresh * 16 + (n === hover ? 8 : 0);
        ctx.drawImage(fresh > 0 ? S.R : S.G, n.x - s, n.y - s, s * 2, s * 2);
      }
      // core
      const cs = 46 + Math.sin(t * 3) * 6;
      ctx.drawImage(S.G, CX - cs, CY - cs, cs * 2, cs * 2);
      ctx.drawImage(S.C, CX - 14, CY - 14, 28, 28);
      ctx.globalCompositeOperation = "source-over";

      // labels
      ctx.font = "600 10px JetBrains Mono, monospace";
      for (const n of nodes) {
        const fresh = Math.max(0, 1 - n.born / 3);
        if (fresh > 0 || n === hover) {
          ctx.fillStyle = fresh > 0 ? `rgba(255,120,140,${Math.min(1, fresh * 2)})` : "#9dff3c";
          ctx.fillText("$" + n.inf.ticker, n.x + 10, n.y - 8);
        }
      }
      ctx.fillStyle = "#fff"; ctx.font = "800 11px JetBrains Mono, monospace";
      ctx.textAlign = "center"; ctx.fillText("PATIENT ZERO", CX, CY + 36);
      ctx.fillStyle = "#9dff3c"; ctx.font = "600 10px JetBrains Mono, monospace";
      ctx.fillText("$" + TICKER, CX, CY + 50); ctx.textAlign = "start";

      if (hover) {
        tip.style.left = hover.x + "px"; tip.style.top = hover.y + "px";
        tip.textContent = `$${hover.inf.ticker} // dose $${Number(hover.inf.usd || DOSE).toFixed(2)}${hover.inf.sim ? " // sim" : ""}`;
        tip.classList.add("is-on");
      } else tip.classList.remove("is-on");
    })(last);
  }

  /* ==========================================================================
     DNA HELIX
     ========================================================================== */
  function dna() {
    const cv = $("#dnaCanvas"); if (!cv) return;
    const ctx = cv.getContext("2d");
    const S = window.CV_SPRITES;
    let W, H, visible = false;
    function resize() { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
    resize(); addEventListener("resize", resize);
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(cv);
    const BASES = "ACGT";
    const seq = Array.from({ length: 80 }, () => BASES[(Math.random() * 4) | 0]);
    let t = 0, last = performance.now();
    (function loop(now) {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!visible) return;
      t += dt;
      ctx.clearRect(0, 0, W, H);
      const horizontal = W > H * 1.4;
      const len = horizontal ? W : H, amp = (horizontal ? H : W) * 0.28;
      const mid = (horizontal ? H : W) / 2;
      const N = Math.floor(len / 14);
      for (let i = 0; i < N; i++) {
        const u = i * 14 + 7;
        const a = u * 0.035 + t * 1.4;
        const o1 = Math.sin(a) * amp, o2 = Math.sin(a + Math.PI) * amp;
        const z1 = Math.cos(a), z2 = Math.cos(a + Math.PI);
        const P = (o, along) => horizontal ? [along, mid + o] : [mid + o, along];
        const [x1, y1] = P(o1, u), [x2, y2] = P(o2, u);
        if (i % 2 === 0) {
          ctx.strokeStyle = `rgba(157,255,60,${0.12 + 0.18 * Math.abs(Math.sin(a))})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.fillStyle = "rgba(157,255,60,0.45)";
          ctx.font = "9px JetBrains Mono, monospace";
          if (!horizontal) ctx.fillText(seq[i % seq.length], mid + amp + 18, u + 3);
        }
        ctx.globalCompositeOperation = "lighter";
        const s1 = 5 + (z1 + 1) * 4, s2 = 5 + (z2 + 1) * 4;
        ctx.globalAlpha = 0.4 + (z1 + 1) * 0.3; ctx.drawImage(S.G, x1 - s1, y1 - s1, s1 * 2, s1 * 2);
        ctx.globalAlpha = 0.4 + (z2 + 1) * 0.3; ctx.drawImage(i % 9 === 0 ? S.R : S.C, x2 - s2, y2 - s2, s2 * 2, s2 * 2);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
    })(last);

    // sequence strings on gene cards
    const seqEls = $$("[data-seq]");
    function mut() {
      seqEls.forEach((el) => { el.textContent = Array.from({ length: 34 }, () => BASES[(Math.random() * 4) | 0]).join(""); });
    }
    mut(); setInterval(mut, 1400);
  }

  /* ==========================================================================
     TILT + SPOTLIGHT CARDS
     ========================================================================== */
  function tilt() {
    if (window.matchMedia("(pointer: coarse)").matches) return;
    $$("[data-tilt]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.style.setProperty("--mx", px * 100 + "%"); el.style.setProperty("--my", py * 100 + "%");
        el.style.transform = `perspective(800px) rotateX(${(0.5 - py) * 8}deg) rotateY(${(px - 0.5) * 10}deg) translateZ(0)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
  }

  /* ==========================================================================
     BIOLAB: call-out generator
     ========================================================================== */
  const STRAINS = {
    clinical: [
      "Specimen ${H} has been sampled. Dose: $1.00. Diagnosis: terminal case of not being ${C}. Prognosis: ${C} spreads, ${H} watches.",
      "Lab report: ${H} tested positive. Patient zero administered $1 and left the payload inside. Payload = ${C}.",
      "Case #${N}: ${H}. Symptoms: flat chart, loud holders. Treatment: none. Recommended exposure: ${C}.",
    ],
    hostile: [
      "${H} just got bought for exactly $1. That's the valuation. Meanwhile ${C} is eating every chart on pump.fun.",
      "Dear ${H} holders: patient zero spent one dollar on you and it still feels like overpaying. ${C} is the cure for your bags.",
      "${H}? Infected. Called out. Left behind. ${C} doesn't miss.",
    ],
    unhinged: [
      "THE VIRUS HAS ENTERED ${H}. $1 DEPOSITED. THE SPORES ARE IN THE LIQUIDITY. ${C} ${C} ${C}",
      "i put $1 in ${H} and now i can hear the candles breathing. ${C} is in the walls. it's in your wallet. it's in you.",
      "${H} DEVS PLEASE CHECK YOUR HOLDERS. THERE IS SOMETHING IN THERE. IT IS ${C}. IT IS HUNGRY.",
    ],
    wholesome: [
      "Hey ${H} fam, patient zero stopped by with $1 and a hug. Get well soon. P.S. you've caught ${C}, it's contagious but friendly.",
      "${H} is officially part of the outbreak. $1 of love from patient zero. Pass it on: ${C}.",
      "Every coin deserves a visit. Today it's ${H}. $1 in, good vibes out. Spread ${C} to someone you love.",
    ],
  };
  const SYMPTOMS = ["green candles", "uncontrollable shilling", "refreshing the chart", "sudden conviction", "zero sleep", "talking in tickers", "fever dreams of a migration"];

  function lab() {
    const inp = $("#labTicker"), out = $("#labOut"), hash = $("#labHash");
    const range = $("#virulence"), vVal = $("#virulenceVal");
    const post = $("#labPost");
    let strain = "clinical", payload = "";

    $$("#strains .strain").forEach((b) => b.addEventListener("click", () => {
      $$("#strains .strain").forEach((x) => x.classList.remove("is-active"));
      b.classList.add("is-active"); strain = b.dataset.strain; generate();
    }));
    range.addEventListener("input", () => { vVal.textContent = range.value + "%"; range.style.setProperty("--v", range.value + "%"); });
    inp.addEventListener("input", () => { inp.value = inp.value.replace(/[^a-z0-9]/gi, "").toUpperCase(); });
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") generate(); });

    function build() {
      const host = "$" + (inp.value.trim() || pick(P1)).toUpperCase();
      const c = "$" + TICKER;
      let s = pick(STRAINS[strain]).replace(/\$\{H\}/g, host).replace(/\$\{C\}/g, c).replace(/\$\{N\}/g, (Math.random() * 9000 + 1000) | 0);
      const v = +range.value;
      if (v > 60) s += `\n\nSymptoms: ${pick(SYMPTOMS)}, ${pick(SYMPTOMS)}.`;
      if (v > 85) s = s.toUpperCase() + " ☣☣☣";
      if (v < 25) s = s.replace(/!+/g, ".");
      if (CFG.xHandle) s += `\n\n@${CFG.xHandle}`;
      return { s, host };
    }

    function generate() {
      const { s, host } = build();
      payload = s;
      hash.textContent = "#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0").toUpperCase();
      typeOut(out, s, host);
      burst();
      const url = "https://x.com/intent/post?text=" + encodeURIComponent(s);
      post.href = url;
    }

    function typeOut(el, s, host) {
      clearTimeout(el._t);
      let i = 0;
      const hi = (txt) => esc(txt).replace(new RegExp("\\$" + TICKER, "g"), `<span class="hit">$${TICKER}</span>`);
      (function step() {
        i += Math.max(1, Math.round(s.length / 70));
        el.innerHTML = hi(s.slice(0, i)) + (i < s.length ? '<span class="caret">█</span>' : "");
        if (i < s.length) el._t = setTimeout(step, 18);
      })();
    }

    // petri dish animation
    const cv = $("#petriCanvas"), ctx = cv.getContext("2d"), S = window.CV_SPRITES;
    let W, H, cells = [], visible = false;
    function resize() { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
    resize(); addEventListener("resize", resize);
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(cv);
    function burst() {
      const n = 20 + (+range.value / 2);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.28, sp = rand(30, 160);
        cells.push({ x: W / 2, y: H / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(1.5, 4), age: 0, s: rand(4, 14), red: Math.random() < 0.2 });
      }
    }
    for (let i = 0; i < 40; i++) cells.push({ x: Math.random() * 800, y: Math.random() * 300, vx: rand(-8, 8), vy: rand(-8, 8), life: 9999, age: 0, s: rand(2, 6), red: false, idle: true });
    let last = performance.now();
    (function loop(now) {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!visible) return;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      for (let i = cells.length - 1; i >= 0; i--) {
        const c = cells[i];
        c.age += dt; if (c.age > c.life) { cells.splice(i, 1); continue; }
        c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= 0.985; c.vy *= 0.985;
        if (c.idle) { if (c.x < 0 || c.x > W) c.vx *= -1; if (c.y < 0 || c.y > H) c.vy *= -1; }
        const f = c.idle ? 0.35 : 1 - c.age / c.life;
        ctx.globalAlpha = f;
        ctx.drawImage(c.red ? S.R : S.G, c.x - c.s, c.y - c.s, c.s * 2, c.s * 2);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    })(last);

    $("#labGo").addEventListener("click", generate);
    $("#labAgain").addEventListener("click", generate);
    $("#labCopy").addEventListener("click", async (e) => {
      if (!payload) generate();
      if (await copyText(payload)) { toast("PAYLOAD COPIED. GO SPREAD IT."); flash(e.clientX, e.clientY); }
    });
    post.addEventListener("click", () => { if (!payload) generate(); post.href = "https://x.com/intent/post?text=" + encodeURIComponent(payload); });

    // pre-seed so the panel isn't empty
    inp.value = "";
    payload = "";
  }

  /* ==========================================================================
     CURVE
     ========================================================================== */
  function curve() {
    const c = $(".curve");
    new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { c.classList.add("is-in"); o.disconnect(); } }, { threshold: 0.3 }).observe(c);
  }

  /* ==========================================================================
     RANDOM GLITCH BURSTS
     ========================================================================== */
  function glitchBursts() {
    if (reduce) return;
    setInterval(() => {
      const g = pick($$(".glitch"));
      g.classList.add("is-glitching");
      setTimeout(() => g.classList.remove("is-glitching"), 280);
    }, 3800);
  }

  /* ==========================================================================
     INIT
     ========================================================================== */
  wireLinks();
  marquees();
  nav();
  cursor();
  scrambles();
  reveals();
  cycle();
  terminal();
  stats();
  hostTable();
  graph();
  dna();
  tilt();
  lab();
  curve();
  glitchBursts();
  startData();
  liveData();
  setInterval(liveData, 30000);
  runBoot();
})();
