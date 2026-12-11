/* ==========================================================================
   $CVIRUS: UI engine
   ========================================================================== */
(function () {
  "use strict";

  const CFG = window.CVIRUS_CONFIG || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarse = matchMedia("(pointer: coarse)").matches;
  const DPR = Math.min(devicePixelRatio || 1, 2);
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const pad = (n, l = 2) => String(n).padStart(l, "0");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const TICKER = (CFG.ticker || "CVIRUS").toUpperCase();
  const DOSE = Number(CFG.dose) || 1;
  const HAS_GSAP = !!(window.gsap && window.ScrollTrigger);
  const S = () => window.CV_SPRITES;
  if (HAS_GSAP) gsap.registerPlugin(ScrollTrigger);

  /* ==========================================================================
     SOUND (synthesised, off by default)
     ========================================================================== */
  const Sound = (() => {
    let ctx, master, on = false;
    function init() {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 260; f.Q.value = 7; f.connect(master);
      const g = ctx.createGain(); g.gain.value = 0.045; g.connect(f);
      [[55, "sawtooth"], [55.35, "sawtooth"], [82.4, "sine"], [27.5, "sine"]].forEach(([fr, ty]) => {
        const o = ctx.createOscillator(); o.type = ty; o.frequency.value = fr; o.connect(g); o.start();
      });
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
      const lg = ctx.createGain(); lg.gain.value = 170; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    }
    function toggle() {
      if (!ctx) init();
      if (ctx.state === "suspended") ctx.resume();
      on = !on;
      master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.4);
      return on;
    }
    function blip(freq = 880, dur = 0.07, type = "square", vol = 0.04, end = 0.5) {
      if (!on) return;
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * end), t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
    }
    function noise(dur = 0.08, vol = 0.06, freq = 2400) {
      if (!on) return;
      const t = ctx.currentTime, len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = freq; bp.Q.value = 1.2;
      const g = ctx.createGain(); g.gain.value = vol;
      src.connect(bp); bp.connect(g); g.connect(master); src.start(t);
    }
    function boom() { blip(140, 0.7, "sine", 0.22, 0.25); noise(0.4, 0.12, 600); }
    function infect() { blip(660, 0.12, "triangle", 0.05, 2.2); noise(0.05, 0.04, 5000); }
    return { toggle, blip, noise, boom, infect, get on() { return on; } };
  })();

  /* ==========================================================================
     UTIL UI
     ========================================================================== */
  const toastEl = $("#toast");
  let toastT;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add("is-on");
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("is-on"), 2300);
    Sound.blip(1200, 0.05, "square", 0.03, 1.5);
  }
  function flash(x, y) {
    const f = document.createElement("div"); f.className = "flash";
    f.style.setProperty("--fx", x + "px"); f.style.setProperty("--fy", y + "px");
    document.body.appendChild(f); setTimeout(() => f.remove(), 800);
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const ta = document.createElement("textarea"); ta.value = text; ta.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand("copy"); } catch {}
      ta.remove(); return ok;
    }
  }
  function siteUrl() { return /^https?:/.test(location.protocol) ? location.origin + location.pathname.replace(/index\.html$/, "") : ""; }

  /* ==========================================================================
     SMOOTH SCROLL
     ========================================================================== */
  let lenis = null;
  function smooth() {
    if (reduce || !window.Lenis) return;
    lenis = new Lenis({ lerp: 0.095, smoothWheel: true, wheelMultiplier: 0.95 });
    window.lenis = lenis;
    if (HAS_GSAP) {
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
    }
    lenis.stop();
  }
  function scrollToHash(hash) {
    const el = hash === "#top" ? document.body : $(hash);
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: hash === "#top" ? 0 : -10, duration: 1.6 });
    else el.scrollIntoView({ behavior: "smooth" });
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute("href").length < 2) return;
    e.preventDefault(); scrollToHash(a.getAttribute("href"));
  });

  /* ==========================================================================
     SPLIT TEXT
     ========================================================================== */
  function splitEl(el) {
    if (el._split) return el._split;
    const text = el.textContent.trim();
    el.textContent = "";
    const chars = [];
    text.split(/(\s+)/).forEach((part) => {
      if (/^\s+$/.test(part)) { el.appendChild(document.createTextNode(" ")); return; }
      const w = document.createElement("span"); w.className = "w";
      for (const c of part) {
        const s = document.createElement("span"); s.className = "ch"; s.textContent = c;
        w.appendChild(s); chars.push(s);
      }
      el.appendChild(w);
    });
    el._split = chars;
    return chars;
  }
  function splits() {
    $$("[data-split]").forEach((el) => {
      const chars = splitEl(el);
      if (!HAS_GSAP || reduce) return;
      gsap.set(chars, { yPercent: 110, rotate: 6 });
      if (el.closest(".hero")) return; // hero animates after loader
      ScrollTrigger.create({
        trigger: el, start: "top 88%", once: true,
        onEnter: () => gsap.to(chars, { yPercent: 0, rotate: 0, duration: 1.3, ease: "expo.out", stagger: 0.028 }),
      });
    });
  }
  function heroIn() {
    const chars = $(".hero__title [data-split]")._split || [];
    if (HAS_GSAP && !reduce) {
      const tl = gsap.timeline();
      tl.to(chars, { yPercent: 0, rotate: 0, duration: 1.6, ease: "expo.out", stagger: 0.06 }, 0.1)
        .from(".hero__kicker, .hero__type, .hero__lede, .ca, .hero .cta-row", { y: 30, opacity: 0, duration: 1.2, ease: "expo.out", stagger: 0.08 }, 0.35)
        .from(".hero__top > *", { y: -20, opacity: 0, duration: 1, ease: "expo.out", stagger: 0.08 }, 0.2)
        .from(".hero__spec .spec", { y: 30, opacity: 0, duration: 1, ease: "expo.out", stagger: 0.06 }, 0.5);
    }
    const g = $(".hero__title .glitch");
    g.classList.add("is-glitching"); setTimeout(() => g.classList.remove("is-glitching"), 900);
  }

  /* ==========================================================================
     LOADER
     ========================================================================== */
  const LOG = [
    ["", "mount /dev/petri0"], ["", "load genome cvirus.fasta"], ["ok", "capsid proteins sequenced"],
    ["", "connect solana mainnet"], ["", "index pump.fun launches"], ["ok", "patient_zero.wallet armed"],
    ["", `dose_per_host = $${DOSE.toFixed(2)}`], ["err", "containment protocol not responding"], ["err", "CONTAINMENT FAILED"],
  ];
  function loader(done) {
    const L = $("#loader"), num = $("#loaderNum"), bar = $("#loaderBar"), log = $("#loaderLog"), st = $("#loaderStatus");
    const fast = reduce || sessionStorage.getItem("cv_seen");
    const dur = fast ? 600 : 2600;
    const t0 = performance.now();
    let li = 0, finished = false;
    function finish() {
      if (finished) return; finished = true;
      sessionStorage.setItem("cv_seen", "1");
      st.textContent = "RELEASED";
      L.classList.add("is-done");
      document.body.classList.remove("is-booting");
      setTimeout(() => L.remove(), 1400);
      done();
    }
    (function tick(now) {
      if (finished) return;
      const p = clamp((now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 2.2);
      num.textContent = pad(Math.floor(e * 100), 3);
      bar.style.width = e * 100 + "%";
      while (li < LOG.length && li / LOG.length < p) {
        const [c, t] = LOG[li++]; const d = document.createElement("div");
        if (c) d.className = c; d.textContent = `[${pad(li, 2)}] ${t}`; log.appendChild(d);
      }
      if (p >= 1) setTimeout(finish, 250); else requestAnimationFrame(tick);
    })(t0);
    L.addEventListener("click", finish);
  }

  /* ==========================================================================
     CONFIG → DOM
     ========================================================================== */
  function wireLinks() {
    const ca = (CFG.contractAddress || "").trim();
    $$("[data-ca]").forEach((el) => { el.textContent = ca || "INCUBATING… CA DROPS AT LAUNCH"; el.title = ca; });
    const setLink = (sel, url, hideIfEmpty) => {
      $$(sel).forEach((a) => {
        if (url) { a.href = url; a.hidden = false; return; }
        if (hideIfEmpty) { a.hidden = true; a.style.display = "none"; return; }
        a.href = "#"; a.removeAttribute("target");
        a.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); toast("LINK DROPS AT LAUNCH"); }, true);
      });
    };
    setLink("[data-buy]", CFG.buyUrl || (ca ? `https://pump.fun/coin/${ca}` : ""));
    setLink("[data-x]", CFG.xUrl || (CFG.xHandle ? `https://x.com/${CFG.xHandle}` : ""), true);
    setLink("[data-tg]", CFG.telegramUrl || "", true);
    setLink("[data-dexs]", ca ? `https://dexscreener.com/solana/${ca}` : "");
    const dev = (CFG.devWallet || "").trim();
    setLink("[data-devlink]", dev ? `https://solscan.io/account/${dev}` : "");
    $$("[data-dev]").forEach((a) => {
      if (dev) { a.textContent = dev; a.href = `https://solscan.io/account/${dev}`; }
      else { a.textContent = "ISOLATING… WALLET GOES PUBLIC AT LAUNCH"; a.removeAttribute("href"); }
    });
    $$("[data-cfg]").forEach((el) => { const v = CFG[el.dataset.cfg]; if (v != null && v !== "") el.textContent = v; });
    $$("[data-copy-ca]").forEach((b) => b.addEventListener("click", async (e) => {
      if (!ca) { toast("CA DROPS AT LAUNCH"); return; }
      if (await copyText(ca)) { toast("CA COPIED. YOU'RE A CARRIER NOW."); flash(e.clientX, e.clientY); Sound.infect(); }
    }));
  }

  function fmtUsd(n) {
    if (n == null || isNaN(n)) return "--";
    n = Number(n);
    if (n >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
    if (n >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
    if (n >= 1e3) return "$" + (n / 1e3).toFixed(1) + "K";
    if (n >= 1) return "$" + n.toFixed(2);
    const m = n.toFixed(14).match(/^0\.(0*)(\d{1,4})/);
    if (m && m[1].length >= 4) return `$0.0(${m[1].length})${m[2]}`;
    return "$" + n.toPrecision(4);
  }
  async function liveData() {
    const ca = (CFG.contractAddress || "").trim();
    if (!ca) return;
    try {
      const r = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(ca)}`);
      if (!r.ok) return;
      const j = await r.json();
      const pairs = (j.pairs || []).filter((p) => p.chainId === "solana");
      if (!pairs.length) return;
      const p = pairs.sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0];
      const set = (k, v, cls) => $$(`[data-live="${k}"]`).forEach((el) => { el.textContent = v; el.className = cls || ""; });
      const ch = p.priceChange?.h24;
      set("price", fmtUsd(p.priceUsd), ch == null ? "" : ch >= 0 ? "up" : "down");
      set("mcap", fmtUsd(p.marketCap || p.fdv));
      const tag = $("#liveTag"); tag.textContent = ch == null ? "LIVE" : (ch > 0 ? "+" : "") + Number(ch).toFixed(1) + "%"; tag.classList.add("is-live");
    } catch { /* keep placeholders */ }
  }

  /* ==========================================================================
     CURSOR + TRAIL + MAGNETIC
     ========================================================================== */
  function cursor() {
    if (coarse) return;
    const c = $("#cursor"), d = $("#cursorDot");
    let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y, px = x, py = y;
    const trail = $("#trailCanvas"), tctx = trail.getContext("2d");
    const parts = [];
    function rs() { trail.width = innerWidth * DPR; trail.height = innerHeight * DPR; tctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
    rs(); addEventListener("resize", rs);
    addEventListener("pointermove", (e) => {
      x = e.clientX; y = e.clientY;
      d.style.transform = `translate3d(${x}px,${y}px,0)`;
      const sp = Math.hypot(x - px, y - py);
      if (!reduce && sp > 4 && parts.length < 140) {
        const n = Math.min(3, sp / 14 | 0) + 1;
        for (let i = 0; i < n; i++) parts.push({ x, y, vx: rand(-0.6, 0.6) + (x - px) * 0.03, vy: rand(-0.6, 0.6) + (y - py) * 0.03, life: rand(0.5, 1.1), age: 0, s: rand(3, 9), red: Math.random() < 0.06 });
      }
      px = x; py = y;
    });
    let last = performance.now();
    (function tick(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      cx += (x - cx) * 0.2; cy += (y - cy) * 0.2;
      c.style.transform = `translate3d(${cx}px,${cy}px,0)`;
      tctx.clearRect(0, 0, innerWidth, innerHeight);
      const sp = S();
      if (sp && parts.length) {
        tctx.globalCompositeOperation = "lighter";
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i]; p.age += dt;
          if (p.age > p.life) { parts.splice(i, 1); continue; }
          p.x += p.vx; p.y += p.vy; p.vy -= 0.02;
          const k = 1 - p.age / p.life;
          tctx.globalAlpha = k * 0.8;
          const s = p.s * (0.5 + k * 0.5);
          tctx.drawImage(p.red ? sp.R : sp.G, p.x - s, p.y - s, s * 2, s * 2);
        }
        tctx.globalAlpha = 1; tctx.globalCompositeOperation = "source-over";
      }
      requestAnimationFrame(tick);
    })(last);
    const HOV = "a,button,summary,input,[data-tilt],.tile";
    document.addEventListener("pointerover", (e) => { if (e.target.closest(HOV)) { c.classList.add("is-hover"); } });
    document.addEventListener("pointerout", (e) => { if (e.target.closest(HOV)) c.classList.remove("is-hover"); });
    $$("[data-magnetic]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.22}px, ${(e.clientY - r.top - r.height / 2) * 0.32}px)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
    document.addEventListener("pointerenter", (e) => { if (e.target.closest && e.target.closest(".btn,.nav__links a")) Sound.blip(2400, 0.025, "square", 0.015, 1); }, true);
  }

  /* ==========================================================================
     SCRAMBLE + TYPEWRITER
     ========================================================================== */
  const GLYPHS = "!<>-_\\/[]{}=+*^?#☣01ACGT";
  function scramble(el, final, dur = 900) {
    if (el._scr) cancelAnimationFrame(el._scr);
    final = final ?? el.dataset.final ?? el.textContent;
    el.dataset.final = final;
    const st = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - st) / dur);
      let out = "";
      for (let i = 0; i < final.length; i++) out += final[i] === " " || i / final.length < p ? final[i] : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      el.textContent = out;
      if (p < 1) el._scr = requestAnimationFrame(step);
    };
    el._scr = requestAnimationFrame(step);
  }
  const HERO_LINES = ["patient zero is on pump.fun.", "$1 in. call-out out. $CVIRUS left behind.", "your favourite chart is a host.", "no vaccine. no cure. just spread.", "every holder is a carrier."];
  function heroType() {
    const el = $("#heroType"); let li = 0, ci = 0, del = false;
    (function tick() {
      const line = HERO_LINES[li];
      if (!del) { ci++; el.textContent = "> " + line.slice(0, ci); if (ci >= line.length) { del = true; return setTimeout(tick, 2300); } setTimeout(tick, rand(26, 64)); }
      else { ci -= 2; el.textContent = "> " + line.slice(0, Math.max(0, ci)); if (ci <= 0) { del = false; li = (li + 1) % HERO_LINES.length; return setTimeout(tick, 300); } setTimeout(tick, 15); }
    })();
  }

  /* ==========================================================================
     NAV + HUD
     ========================================================================== */
  function nav() {
    const navEl = $("#nav");
    $("#burger").addEventListener("click", () => navEl.classList.toggle("is-open"));
    $$("#navLinks a").forEach((a) => a.addEventListener("click", () => navEl.classList.remove("is-open")));
    $$("[data-scramble]").forEach((el) => el.parentElement.addEventListener("pointerenter", () => scramble(el, null, 450)));

    const snd = $("#soundToggle");
    snd.addEventListener("click", () => {
      const on = Sound.toggle();
      snd.setAttribute("aria-pressed", on); snd.querySelector("em").textContent = on ? "SOUND ON" : "SOUND OFF";
      if (on) Sound.infect();
    });

    const fill = $("#exposureFill"), val = $("#exposureVal");
    const links = new Map($$("#navLinks a").map((a) => [a.getAttribute("href").slice(1), a]));
    const sections = $$("main > section[id]");
    let lastY = scrollY;
    function onScroll() {
      const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
      const p = h > 0 ? y / h : 0;
      navEl.classList.toggle("is-scrolled", y > 30);
      if (!navEl.classList.contains("is-open")) navEl.classList.toggle("is-hidden", y > innerHeight && y > lastY + 2);
      if (y < lastY - 2) navEl.classList.remove("is-hidden");
      lastY = y;
      fill.style.height = p * 100 + "%";
      val.textContent = pad(Math.round(p * 100), 3) + "%";
      let cur = null;
      for (const s of sections) if (s.getBoundingClientRect().top < innerHeight * 0.45) cur = s.id;
      links.forEach((a, id) => a.classList.toggle("is-active", id === cur));
    }
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const up = $("#uptime"), t0 = Date.now();
    setInterval(() => {
      const s = ((Date.now() - t0) / 1000) | 0;
      up.textContent = `${pad((s / 3600) | 0)}:${pad(((s / 60) | 0) % 60)}:${pad(s % 60)}`;
    }, 1000);
    $("#year").textContent = new Date().getFullYear();
    addEventListener("pointermove", (e) => { $("#r0Live").textContent = (13.37 + (e.clientX / innerWidth - 0.5) * 8).toFixed(2) + " → ∞"; });

    // final section glow follows the pointer
    const fin = $(".final");
    fin.addEventListener("pointermove", (e) => {
      const r = fin.getBoundingClientRect();
      fin.style.setProperty("--fx", e.clientX - r.left + "px"); fin.style.setProperty("--fy", e.clientY - r.top + "px");
    });

    document.addEventListener("visibilitychange", () => {
      document.title = document.hidden ? "☣ come back, host…" : "$CVIRUS | Patient Zero Is On Pump.fun";
    });
  }

  /* ==========================================================================
     REVEALS, MARQUEE, MANIFESTO, CURVE
     ========================================================================== */
  function reveals() {
    const io = new IntersectionObserver((ents) => ents.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target, sibs = $$(":scope > .reveal", el.parentElement);
      el.style.transitionDelay = Math.min(Math.max(0, sibs.indexOf(el)) * 0.08, 0.4) + "s";
      el.classList.add("is-in"); io.unobserve(el);
    }), { threshold: 0.1, rootMargin: "0px 0px -40px 0px" });
    $$(".reveal").forEach((el) => io.observe(el));
  }

  function marquees() {
    const tracks = $$("[data-marquee]").map((t, i) => {
      t.innerHTML = t.innerHTML.repeat(4);
      return { t, x: 0, dir: t.closest(".marquee--rev") ? 1 : -1, base: i ? 0.55 : 0.8 };
    });
    let vel = 0, lastY = scrollY, sdir = 1;
    (function tick() {
      const dy = scrollY - lastY; lastY = scrollY;
      if (dy) sdir = Math.sign(dy);
      vel += (Math.abs(dy) - vel) * 0.1;
      for (const m of tracks) {
        const period = m.t.scrollWidth / 4 || 1;
        m.x += (m.base + vel * 0.35) * m.dir * sdir;
        if (m.x <= -period) m.x += period; if (m.x > 0) m.x -= period;
        m.t.style.transform = `translate3d(${m.x}px,0,0)`;
      }
      requestAnimationFrame(tick);
    })();
  }

  function manifesto() {
    const p = $("[data-words]"); if (!p) return;
    const words = [];
    const wrapText = (node, parent, hot) => {
      node.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { parent.appendChild(document.createTextNode(" ")); return; }
        const s = document.createElement("span"); s.className = "wd"; s.textContent = part;
        s._hot = hot || /CVIRUS/.test(part);
        parent.appendChild(s); words.push(s);
      });
    };
    Array.from(p.childNodes).forEach((n) => {
      if (n.nodeType === 3) { const frag = document.createDocumentFragment(); wrapText(n, frag); p.replaceChild(frag, n); }
      else if (n.nodeType === 1) { const t = n.textContent; n.textContent = ""; wrapText({ textContent: t }, n, false); }
    });
    const update = (pr) => {
      const n = Math.round(pr * words.length);
      words.forEach((w, i) => { w.classList.toggle("is-lit", i < n); w.classList.toggle("is-hot", i < n && w._hot); });
    };
    if (HAS_GSAP && !reduce) ScrollTrigger.create({ trigger: p, start: "top 78%", end: "bottom 45%", scrub: true, onUpdate: (s) => update(s.progress) });
    else update(1);
  }

  function curve() {
    const line = $(".curve__line");
    if (HAS_GSAP) gsap.to(line, { strokeDashoffset: 0, ease: "none", scrollTrigger: { trigger: ".curve", start: "top 85%", end: "bottom 40%", scrub: 1 } });
    else line.style.strokeDashoffset = 0;
  }

  /* ==========================================================================
     SEQUENCE (pinned scroll story)
     ========================================================================== */
  function sequence() {
    const sec = $(".seq"), steps = $$(".seq__steps li[data-i]"), bar = $("#seqBar");
    const mc = $("#mockMc"), curveI = $("#mockCurve"), curveV = $("#mockCurveVal"), tabs = $$(".mock__tabs span");
    const comment = $("#mockComment");
    const COMMENT = `$FROGWIF, you've been infected. patient zero just bought $1 of you. symptoms: watching $${TICKER} outrun your chart. cure: none.`;

    // split vein path into separate subpaths so they grow simultaneously
    const veinSvg = $(".mock__veins"), vp = veinSvg.querySelector("path");
    const subs = vp.getAttribute("d").split(/(?=M)/).map((d) => {
      const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("d", d.trim()); p.setAttribute("pathLength", "1"); veinSvg.appendChild(p); return p;
    });
    vp.remove();

    // mock chart
    const cv = $("#mockChart"), cx = cv.getContext("2d");
    const pts = []; let v = 50;
    for (let i = 0; i < 60; i++) { v += rand(-4, 3.6); v = clamp(v, 15, 80); pts.push(v); }
    function drawChart(stage, vprog) {
      const w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
      cv.width = w * DPR; cv.height = h * DPR; cx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const data = pts.slice();
      if (stage >= 1) data.push(data[data.length - 1] + 2);
      if (stage >= 3) for (let i = 0; i < 14; i++) data.push(data[data.length - 1] + (6 + i * 0.6) * vprog);
      const min = Math.min(...data) - 5, max = Math.max(...data, 90) + 5;
      const cw = w / data.length;
      data.forEach((d, i) => {
        const prev = i ? data[i - 1] : d;
        const up = d >= prev, y1 = h - ((prev - min) / (max - min)) * h, y2 = h - ((d - min) / (max - min)) * h;
        const infected = stage >= 3 && i >= pts.length;
        cx.fillStyle = infected ? "#9dff3c" : up ? "rgba(157,255,60,.55)" : "rgba(255,42,77,.55)";
        if (stage >= 1 && i === pts.length) cx.fillStyle = "#fff";
        cx.fillRect(i * cw + cw * 0.18, Math.min(y1, y2), cw * 0.64, Math.max(1.5, Math.abs(y2 - y1)));
      });
    }

    let stage = -1, typed = false, typeT;
    function typeComment() {
      if (typed) return; typed = true;
      let i = 0; clearTimeout(typeT);
      const hi = (t) => esc(t).replace(new RegExp("\\$" + TICKER, "g"), `<span class="hit">$${TICKER}</span>`);
      (function step() { i += 2; comment.innerHTML = hi(COMMENT.slice(0, i)) + (i < COMMENT.length ? "█" : ""); if (i < COMMENT.length) typeT = setTimeout(step, 22); })();
    }
    function setStage(s) {
      if (s === stage) return;
      stage = s;
      steps.forEach((li, i) => li.classList.toggle("is-on", i === s));
      sec.classList.toggle("s1", s >= 1); sec.classList.toggle("s2", s >= 2); sec.classList.toggle("s3", s >= 3);
      tabs.forEach((t) => t.classList.toggle("is-on", (s >= 2) === (t.dataset.tab === "thread")));
      mc.textContent = s >= 3 ? "☣ $9.4K" : s >= 1 ? "$6,901" : "$6.9K";
      curveI.style.width = s >= 3 ? "64%" : s >= 1 ? "13%" : "12%";
      curveV.textContent = s >= 3 ? "64%" : s >= 1 ? "13%" : "12%";
      if (s >= 2) typeComment(); else { typed = false; clearTimeout(typeT); comment.innerHTML = ""; }
      Sound.blip([440, 660, 880, 1320][s] || 440, 0.12, "triangle", 0.05, 1.5);
      if (s === 3) Sound.boom();
    }
    function update(p) {
      sec.classList.toggle("is-scan", p > 0.02);
      const s = Math.min(3, Math.floor(p * 4.0001));
      setStage(s);
      bar.style.width = p * 100 + "%";
      const vprog = clamp((p - 0.75) / 0.2);
      subs.forEach((sp, i) => { sp.style.strokeDashoffset = 1 - clamp(vprog * 1.3 - i * 0.03); });
      drawChart(s, s >= 3 ? vprog : 0);
    }
    update(0);
    addEventListener("resize", () => drawChart(stage, 1));

    if (HAS_GSAP) {
      ScrollTrigger.create({
        trigger: sec, start: "top top", end: () => "+=" + innerHeight * 3.2, pin: ".seq__pin", pinSpacing: true, scrub: true,
        onUpdate: (self) => update(self.progress), anticipatePin: 1,
      });
    } else {
      let p = 0; setInterval(() => { p = (p + 0.01) % 1; update(p); }, 60);
    }
  }

  /* ==========================================================================
     BOARD GAME
     ========================================================================== */
  const P1 = ["PEPE", "WIF", "BONK", "CAT", "DOG", "MOON", "FROG", "GROK", "CHAD", "NPC", "BABY", "GIGA", "MEGA", "SIGMA", "TURBO", "BASED", "HAWK", "SHIB", "POP", "GOAT", "PNUT", "DENG", "FWOG", "SKIBI", "RIZZ", "ELON", "AI", "BRETT", "MOG", "WOJAK", "DUCK", "BEAR", "APE"];
  const P2 = ["", "", "INU", "HAT", "2", "AI", "COIN", "DAD", "KING", "X", "69", "420", "SOL", "ZILLA", "GPT", "CEO", "MAXI"];
  function fakeName() {
    const a = pick(P1), b = pick(P2);
    return { ticker: (a + b).slice(0, 10), name: a.charAt(0) + a.slice(1).toLowerCase() + (b ? " " + b.charAt(0) + b.slice(1).toLowerCase() : "") };
  }
  function avatar(seed) {
    const h = (seed * 137) % 360, h2 = (h + 60) % 360;
    return `<svg class="tile__av" viewBox="0 0 26 26"><defs><linearGradient id="g${seed}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},85%,60%)"/><stop offset="1" stop-color="hsl(${h2},80%,45%)"/></linearGradient></defs><rect width="26" height="26" rx="5" fill="url(#g${seed})"/><circle cx="9" cy="11" r="2.4" fill="#fff"/><circle cx="17" cy="11" r="2.4" fill="#fff"/><circle cx="9.5" cy="11.5" r="1.1" fill="#000"/><circle cx="17.5" cy="11.5" r="1.1" fill="#000"/><path d="M8 17 Q13 ${seed % 2 ? 21 : 15} 18 17" stroke="#000" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>`;
  }
  function spark(up) {
    let v = 50, d = "";
    for (let i = 0; i <= 20; i++) { v = clamp(v + rand(-9, up ? 10 : 8), 5, 95); d += (i ? "L" : "M") + i * 5 + "," + (100 - v); }
    return `<svg class="tile__spark" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${d}"/></svg>`;
  }

  function board() {
    const grid = $("#boardGrid"), wrap = $(".board__wrap");
    const dosesEl = $("#boardDoses"), countEl = $("#boardCount"), timeEl = $("#boardTime"), bestEl = $("#boardBest");
    const result = $("#boardResult");
    const DOSES = 3;
    let C, R, tiles, doses, started, over, t0, elapsed, spreadT;
    const best = () => Number(localStorage.getItem("cv_best") || 0);
    const showBest = () => { bestEl.textContent = best() ? best().toFixed(2) + "s" : "--"; };
    showBest();

    const colsFor = () => { const w = grid.clientWidth || innerWidth; return w > 1100 ? 8 : w > 780 ? 6 : w > 470 ? 4 : 3; };
    const nb = (i) => {
      const r = (i / C) | 0, c = i % C, out = [];
      if (r > 0) out.push(i - C); if (r < R - 1) out.push(i + C); if (c > 0) out.push(i - 1); if (c < C - 1) out.push(i + 1);
      return out;
    };
    function components(dead) {
      const seen = new Set(); let n = 0;
      for (let i = 0; i < C * R; i++) {
        if (dead.has(i) || seen.has(i)) continue;
        n++; const st = [i]; seen.add(i);
        while (st.length) { const k = st.pop(); for (const j of nb(k)) if (!dead.has(j) && !seen.has(j)) { seen.add(j); st.push(j); } }
      }
      return n;
    }
    function renderDoses() { dosesEl.innerHTML = Array.from({ length: DOSES }, (_, i) => `<i class="${i >= doses ? "is-used" : ""}"></i>`).join(""); }
    function hud() {
      const live = tiles.filter((t) => !t.dead).length, inf = tiles.filter((t) => t.inf).length;
      countEl.textContent = `${inf} / ${live}`;
      renderDoses();
      return { live, inf };
    }

    function newBoard() {
      clearInterval(spreadT);
      C = colsFor(); R = C >= 8 ? 4 : C >= 6 ? 5 : C >= 4 ? 6 : 7;
      grid.style.setProperty("--cols", C);
      const N = C * R;
      let dead;
      for (let tries = 0; tries < 80; tries++) {
        dead = new Set();
        const k = Math.round(N * 0.16);
        while (dead.size < k) dead.add((Math.random() * N) | 0);
        const comp = components(dead);
        if (comp >= 2 && comp <= DOSES) break;
      }
      doses = DOSES; started = false; over = false; elapsed = 0;
      timeEl.textContent = "0.00s";
      result.classList.remove("is-on", "is-lose");
      grid.innerHTML = "";
      tiles = [];
      for (let i = 0; i < N; i++) {
        const nm = fakeName(), isDead = dead.has(i);
        const el = document.createElement("button");
        el.className = "tile" + (isDead ? " is-dead" : "");
        el.innerHTML = `${avatar(i + ((Math.random() * 999) | 0))}${spark(!isDead)}<span class="tile__st">${isDead ? "RUGGED" : "CLEAN"}</span><span class="tile__tk">$${nm.ticker}</span><span class="tile__nm">${nm.name}</span><span class="tile__fx"></span>`;
        el.addEventListener("click", (e) => onClick(i, e));
        grid.appendChild(el);
        tiles.push({ el, dead: isDead, inf: false });
      }
      hud();
    }

    function center(el) {
      const a = el.getBoundingClientRect(), b = wrap.getBoundingClientRect();
      return [a.left - b.left + a.width / 2, a.top - b.top + a.height / 2];
    }
    function spore(from, to, cb) {
      const [x1, y1] = center(tiles[from].el), [x2, y2] = center(tiles[to].el);
      const s = document.createElement("span"); s.className = "board__spore"; wrap.appendChild(s);
      const a = s.animate([{ transform: `translate(${x1}px,${y1}px) scale(.6)` }, { transform: `translate(${x2}px,${y2}px) scale(1.2)` }], { duration: 320, easing: "cubic-bezier(.5,0,.5,1)" });
      a.onfinish = () => { s.remove(); cb(); };
    }
    function infect(i, ox = 50, oy = 50) {
      const t = tiles[i];
      if (t.inf || t.dead) return;
      t.inf = true;
      t.el.style.setProperty("--ox", ox + "%"); t.el.style.setProperty("--oy", oy + "%");
      t.el.classList.add("is-infected", "is-new");
      t.el.querySelector(".tile__st").textContent = "CALLED OUT";
      setTimeout(() => t.el.classList.remove("is-new"), 700);
      Sound.infect();
      const { live, inf } = hud();
      if (inf === live) end(true);
    }
    function onClick(i, e) {
      const t = tiles[i];
      if (over || t.dead || t.inf) { if (t.dead) toast("RUGGED. NOTHING LEFT TO INFECT."); return; }
      if (doses <= 0) { toast("OUT OF DOSES. LET IT SPREAD."); return; }
      doses--;
      const r = t.el.getBoundingClientRect();
      infect(i, ((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
      flash(e.clientX, e.clientY);
      if (!started) start();
      hud();
    }
    function start() {
      started = true; t0 = performance.now();
      (function tick() { if (over || !started) return; elapsed = (performance.now() - t0) / 1000; timeEl.textContent = elapsed.toFixed(2) + "s"; requestAnimationFrame(tick); })();
      spreadT = setInterval(spread, 380);
    }
    const pending = new Set();
    function spread() {
      if (over) return;
      let frontier = 0;
      tiles.forEach((t, i) => {
        if (!t.inf) return;
        nb(i).forEach((j) => {
          const n = tiles[j];
          if (n.inf || n.dead || pending.has(j)) return;
          frontier++;
          if (Math.random() < 0.3) {
            pending.add(j);
            const dx = (j % C) - (i % C), dy = ((j / C) | 0) - ((i / C) | 0);
            spore(i, j, () => { pending.delete(j); infect(j, 50 - dx * 50, 50 - dy * 50); });
          }
        });
      });
      if (!frontier && !pending.size && doses === 0) {
        const { live, inf } = hud();
        if (inf < live) end(false);
      }
    }
    function end(win) {
      over = true; clearInterval(spreadT);
      const used = DOSES - doses, time = elapsed.toFixed(2);
      $("#resultK").textContent = win ? "PANDEMIC ACHIEVED" : "CONTAINED";
      $("#resultTitle").textContent = win ? `Board infected in ${time}s` : "The outbreak stalled";
      result.classList.toggle("is-lose", !win);
      let txt = win ? `${used} dose${used === 1 ? "" : "s"} used. Every live coin on the board got called out.` : "You ran out of doses with healthy coins left. Rugged coins block the spread, so place your doses where they reach.";
      if (win && (!best() || elapsed < best())) { localStorage.setItem("cv_best", elapsed.toFixed(2)); txt += " New personal best."; showBest(); }
      $("#resultText").textContent = txt;
      const share = win
        ? `I infected the entire board in ${time}s with ${used} dose${used === 1 ? "" : "s"}. Patient zero would be proud. $${TICKER} ☣`
        : `The board resisted me. Not for long. $${TICKER} ☣`;
      $("#resultShare").href = "https://x.com/intent/post?text=" + encodeURIComponent(share + (siteUrl() ? "\n" + siteUrl() : ""));
      setTimeout(() => result.classList.add("is-on"), win ? 500 : 200);
      if (win) Sound.boom();
    }
    $("#boardReset").addEventListener("click", newBoard);
    $("#resultAgain").addEventListener("click", newBoard);
    let lastC = 0;
    addEventListener("resize", () => { const c = colsFor(); if (c !== lastC && !started) { lastC = c; newBoard(); } });
    lastC = colsFor();
    newBoard();
  }

  /* ==========================================================================
     INFECTION DATA (real or labelled simulation)
     ========================================================================== */
  const REAL = Array.isArray(CFG.infections) && CFG.infections.length > 0;
  const infections = [], listeners = [];
  const onInfect = (fn) => listeners.push(fn);
  function addInfection(inf, quiet) { infections.push(inf); listeners.forEach((fn) => fn(inf, quiet)); }
  function startData() {
    const badge = $("#modeBadge");
    if (REAL) {
      badge.textContent = "LIVE FROM PATIENT ZERO"; badge.classList.add("is-live");
      CFG.infections.slice().sort((a, b) => new Date(a.time || 0) - new Date(b.time || 0))
        .forEach((inf) => addInfection({ usd: DOSE, ...inf, ticker: String(inf.ticker || "???").replace(/^\$/, "").toUpperCase() }, true));
    } else {
      badge.textContent = "SIMULATION // REAL LOG STARTS AT LAUNCH";
      let at = Date.now() - 14 * 90 * 1000;
      for (let i = 0; i < 14; i++) { const h = { ...fakeName(), usd: DOSE, sim: true }; at += rand(40, 120) * 1000; h.time = new Date(Math.min(at, Date.now())).toISOString(); addInfection(h, true); }
      const loop = () => { addInfection({ ...fakeName(), usd: DOSE, sim: true, time: new Date().toISOString() }, false); setTimeout(loop, rand(2800, 5400)); };
      setTimeout(loop, 2500);
    }
  }

  function terminal() {
    const term = $("#term");
    const ts = (d) => { d = new Date(d); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`; };
    const line = (html) => { const el = document.createElement("div"); el.className = "ln"; el.innerHTML = html; term.appendChild(el); while (term.children.length > 40) term.firstChild.remove(); };
    line(`<span class="t">[--:--:--]</span> <span class="ok">patient_zero</span> online. dose=$${DOSE.toFixed(2)} mode=${REAL ? "LIVE" : "SIMULATION"}`);
    let q = Promise.resolve();
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    onInfect((inf, quiet) => {
      const tk = esc(inf.ticker), t = ts(inf.time || Date.now());
      const proof = (inf.tx ? ` <a class="ok" href="${esc(inf.tx)}" target="_blank" rel="noopener">tx↗</a>` : "") + (inf.post ? ` <a class="ok" href="${esc(inf.post)}" target="_blank" rel="noopener">post↗</a>` : "");
      if (quiet) { line(`<span class="t">[${t}]</span> <span class="bad">INFECTED</span> <span class="hl">$${tk}</span> <span class="t">dose $${Number(inf.usd || DOSE).toFixed(2)}</span>${proof}`); return; }
      q = q.then(async () => {
        line(`<span class="t">[${t}]</span> <span class="warn">scan</span> host detected: <span class="hl">$${tk}</span>`); await wait(380);
        line(`<span class="t">[${t}]</span> <span class="ok">inject</span> buying $${Number(inf.usd || DOSE).toFixed(2)} of $${tk} ...${inf.sim ? " <span class='t'>(sim)</span>" : ""}`); await wait(420);
        line(`<span class="t">[${t}]</span> <span class="ok">broadcast</span> "$${tk}, you've been infected. $${TICKER}"`); await wait(300);
        line(`<span class="t">[${t}]</span> <span class="bad">INFECTED</span> <span class="hl">$${tk}</span> → host #${infections.indexOf(inf) + 1}${proof}`);
      });
    });
  }

  function stats() {
    const els = { h: $("#statHosts"), d: $("#statDose"), c: $("#statCalls") };
    const series = { hosts: [], dose: [], calls: [] }, shown = { h: 0, d: 0, c: 0 };
    const animateTo = (k, to, fmt) => {
      const from = shown[k]; shown[k] = to; const st = performance.now();
      (function s(now) { const p = Math.min(1, (now - st) / 800), e = 1 - Math.pow(1 - p, 3); els[k].textContent = fmt(from + (to - from) * e); if (p < 1) requestAnimationFrame(s); })(st);
    };
    const fmtI = (v) => Math.round(v).toLocaleString();
    onInfect(() => {
      const n = infections.length, d = infections.reduce((s, i) => s + Number(i.usd || DOSE), 0);
      animateTo("h", n, fmtI); animateTo("d", d, (v) => v.toFixed(2)); animateTo("c", n, fmtI);
      series.hosts.push(n); series.dose.push(d); series.calls.push(n + Math.random() * 0.4);
      Object.values(series).forEach((s) => { if (s.length > 40) s.shift(); });
      draw();
    });
    function draw() {
      $$("[data-spark]").forEach((c) => {
        const s = series[c.dataset.spark]; const w = c.clientWidth, h = c.clientHeight; if (!s.length || !w) return;
        c.width = w * DPR; c.height = h * DPR; const x = c.getContext("2d"); x.setTransform(DPR, 0, 0, DPR, 0, 0);
        const min = Math.min(...s), rng = Math.max(...s) - min || 1;
        const pts = s.map((v, i) => [(i / Math.max(1, s.length - 1)) * w, h - 3 - ((v - min) / rng) * (h - 6)]);
        const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(157,255,60,.3)"); g.addColorStop(1, "rgba(157,255,60,0)");
        x.beginPath(); x.moveTo(0, h); pts.forEach((p) => x.lineTo(p[0], p[1])); x.lineTo(w, h); x.fillStyle = g; x.fill();
        x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.strokeStyle = "#9dff3c"; x.lineWidth = 1.5; x.stroke();
        const l = pts[pts.length - 1]; x.fillStyle = "#fff"; x.beginPath(); x.arc(l[0], l[1], 2.5, 0, 7); x.fill();
      });
    }
    addEventListener("resize", draw);
  }

  function hostTable() {
    const body = $("#hostsBody"), count = $("#hostsCount");
    const fmtT = (d) => { d = new Date(d); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`; };
    onInfect((inf) => {
      const row = document.createElement("div"); row.className = "hosts__row";
      const proof = [];
      if (inf.tx) proof.push(`<a href="${esc(inf.tx)}" target="_blank" rel="noopener">TX ↗</a>`);
      if (inf.post) proof.push(`<a href="${esc(inf.post)}" target="_blank" rel="noopener">CALL-OUT ↗</a>`);
      if (inf.ca) proof.push(`<a href="https://pump.fun/coin/${esc(inf.ca)}" target="_blank" rel="noopener">HOST ↗</a>`);
      row.innerHTML = `<span>${fmtT(inf.time || Date.now())}</span><span><span class="tk">$${esc(inf.ticker)}</span>${inf.name ? `<span class="nm">${esc(inf.name)}</span>` : ""}</span><span>$${Number(inf.usd || DOSE).toFixed(2)}</span><span class="st">${inf.sim ? "SIMULATED" : "INFECTED"}</span><span class="pf">${proof.length ? proof.join("") : `<span class="na">${inf.sim ? "demo data" : "pending"}</span>`}</span>`;
      body.prepend(row); while (body.children.length > 60) body.lastChild.remove();
      count.textContent = `${infections.length} RECORDS`;
    });
  }

  function graph() {
    const cv = $("#graphCanvas"), tip = $("#graphTip"), ctx = cv.getContext("2d");
    let W, H, CX, CY, visible = false, mouse = null;
    const nodes = [], pulses = [];
    function resize() { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); CX = W / 2; CY = H / 2 - 10; }
    resize(); addEventListener("resize", resize);
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(cv);
    cv.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; });
    cv.addEventListener("pointerleave", () => { mouse = null; tip.classList.remove("is-on"); });
    onInfect((inf, quiet) => {
      const i = nodes.length;
      const parent = i > 4 && Math.random() < 0.3 ? nodes[(Math.random() * i) | 0] : null;
      const n = { inf, ang: i * 2.39996 + rand(-0.15, 0.15), dist: 0.28 + Math.min(0.62, Math.sqrt(i + 1) * 0.085) + rand(-0.03, 0.03), parent, born: quiet ? -10 : 0, ph: Math.random() * 6.28, x: CX, y: CY };
      nodes.push(n); if (nodes.length > 70) nodes.shift();
      if (!quiet) pulses.push({ n, t: 0 });
    });
    let t = 0, last = performance.now();
    (function loop(now) {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!visible || !S()) return;
      t += dt; ctx.clearRect(0, 0, W, H);
      const maxR = Math.hypot(W, H) / 2;
      ctx.save(); ctx.translate(CX, CY);
      for (let r = 60; r < maxR; r += 60) { ctx.strokeStyle = "rgba(157,255,60,0.06)"; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); }
      if (ctx.createConicGradient) {
        const g = ctx.createConicGradient((t * 0.9) % 6.283 - 0.6, 0, 0);
        g.addColorStop(0, "rgba(157,255,60,0)"); g.addColorStop(0.09, "rgba(157,255,60,0.14)"); g.addColorStop(0.1, "rgba(157,255,60,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, maxR, 0, 7); ctx.fill();
      }
      ctx.restore();
      const R = Math.min(W, H) / 2 - 30; let hover = null;
      for (const n of nodes) {
        n.born += dt;
        const wob = Math.sin(t * 0.8 + n.ph) * 0.015;
        const tx = CX + Math.cos(n.ang + t * 0.02) * (n.dist + wob) * R * (W / Math.min(W, H)) * 0.9, ty = CY + Math.sin(n.ang + t * 0.02) * (n.dist + wob) * R;
        n.x += (tx - n.x) * 0.08; n.y += (ty - n.y) * 0.08;
        if (mouse && Math.hypot(mouse.x - n.x, mouse.y - n.y) < 12) hover = n;
      }
      for (const n of nodes) {
        const par = n.parent && nodes.includes(n.parent) ? n.parent : null;
        const fx = par ? par.x : CX, fy = par ? par.y : CY, fresh = Math.max(0, 1 - n.born / 3);
        ctx.strokeStyle = fresh > 0 ? `rgba(255,42,77,${0.25 + fresh * 0.6})` : n === hover ? "rgba(157,255,60,0.7)" : "rgba(157,255,60,0.13)";
        ctx.lineWidth = 1;
        const mx = (fx + n.x) / 2 + (n.y - fy) * 0.12, my = (fy + n.y) / 2 - (n.x - fx) * 0.12;
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(mx, my, n.x, n.y); ctx.stroke();
        const k = (t * 0.35 + n.ph) % 1, px = (1 - k) * (1 - k) * fx + 2 * (1 - k) * k * mx + k * k * n.x, py = (1 - k) * (1 - k) * fy + 2 * (1 - k) * k * my + k * k * n.y;
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.6; ctx.drawImage(S().G, px - 4, py - 4, 8, 8); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i]; p.t += dt; if (p.t > 1.6) { pulses.splice(i, 1); continue; }
        ctx.strokeStyle = `rgba(255,42,77,${1 - p.t / 1.6})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.n.x, p.n.y, 6 + p.t * 40, 0, 7); ctx.stroke();
      }
      ctx.globalCompositeOperation = "lighter";
      for (const n of nodes) { const fresh = Math.max(0, 1 - n.born / 3), s = 10 + fresh * 16 + (n === hover ? 8 : 0); ctx.drawImage(fresh > 0 ? S().R : S().G, n.x - s, n.y - s, s * 2, s * 2); }
      const cs = 46 + Math.sin(t * 3) * 6; ctx.drawImage(S().G, CX - cs, CY - cs, cs * 2, cs * 2); ctx.drawImage(S().C, CX - 14, CY - 14, 28, 28);
      ctx.globalCompositeOperation = "source-over";
      ctx.font = "600 10px JetBrains Mono, monospace";
      for (const n of nodes) { const fresh = Math.max(0, 1 - n.born / 3); if (fresh > 0 || n === hover) { ctx.fillStyle = fresh > 0 ? `rgba(255,120,140,${Math.min(1, fresh * 2)})` : "#9dff3c"; ctx.fillText("$" + n.inf.ticker, n.x + 10, n.y - 8); } }
      ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.font = "800 11px JetBrains Mono, monospace"; ctx.fillText("PATIENT ZERO", CX, CY + 36);
      ctx.fillStyle = "#9dff3c"; ctx.font = "600 10px JetBrains Mono, monospace"; ctx.fillText("$" + TICKER, CX, CY + 50); ctx.textAlign = "start";
      if (hover) { tip.style.left = hover.x + "px"; tip.style.top = hover.y + "px"; tip.textContent = `$${hover.inf.ticker} // dose $${Number(hover.inf.usd || DOSE).toFixed(2)}${hover.inf.sim ? " // sim" : ""}`; tip.classList.add("is-on"); }
      else tip.classList.remove("is-on");
    })(last);
  }

  /* ==========================================================================
     DNA, TILT
     ========================================================================== */
  function dna() {
    const cv = $("#dnaCanvas"); if (!cv) return;
    const ctx = cv.getContext("2d"); let W, H, visible = false;
    const rs = () => { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); };
    rs(); addEventListener("resize", rs);
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(cv);
    const B = "ACGT", seq = Array.from({ length: 80 }, () => B[(Math.random() * 4) | 0]);
    let t = 0, last = performance.now();
    (function loop(now) {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!visible || !S()) return; t += dt; ctx.clearRect(0, 0, W, H);
      const hz = W > H * 1.4, len = hz ? W : H, amp = (hz ? H : W) * 0.28, mid = (hz ? H : W) / 2, N = Math.floor(len / 14);
      for (let i = 0; i < N; i++) {
        const u = i * 14 + 7, a = u * 0.035 + t * 1.4, o1 = Math.sin(a) * amp, o2 = Math.sin(a + Math.PI) * amp, z1 = Math.cos(a), z2 = -z1;
        const P = (o) => (hz ? [u, mid + o] : [mid + o, u]);
        const [x1, y1] = P(o1), [x2, y2] = P(o2);
        if (i % 2 === 0) {
          ctx.strokeStyle = `rgba(157,255,60,${0.1 + 0.18 * Math.abs(Math.sin(a))})`; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          if (!hz) { ctx.fillStyle = "rgba(157,255,60,0.4)"; ctx.font = "9px JetBrains Mono, monospace"; ctx.fillText(seq[i % seq.length], mid + amp + 20, u + 3); }
        }
        ctx.globalCompositeOperation = "lighter";
        const s1 = 5 + (z1 + 1) * 4, s2 = 5 + (z2 + 1) * 4;
        ctx.globalAlpha = 0.4 + (z1 + 1) * 0.3; ctx.drawImage(S().G, x1 - s1, y1 - s1, s1 * 2, s1 * 2);
        ctx.globalAlpha = 0.4 + (z2 + 1) * 0.3; ctx.drawImage(i % 9 === 0 ? S().R : S().C, x2 - s2, y2 - s2, s2 * 2, s2 * 2);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
    })(last);
    const seqEls = $$("[data-seq]");
    const mut = () => seqEls.forEach((el) => { el.textContent = Array.from({ length: 34 }, () => B[(Math.random() * 4) | 0]).join(""); });
    mut(); setInterval(mut, 1400);
  }
  function tilt() {
    if (coarse) return;
    $$("[data-tilt]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.style.setProperty("--mx", px * 100 + "%"); el.style.setProperty("--my", py * 100 + "%");
        el.style.transform = `perspective(900px) rotateX(${(0.5 - py) * 7}deg) rotateY(${(px - 0.5) * 9}deg)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
  }

  /* ==========================================================================
     BIOLAB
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
    const inp = $("#labTicker"), out = $("#labOut"), hash = $("#labHash"), range = $("#virulence"), vVal = $("#virulenceVal"), post = $("#labPost");
    let strain = "clinical", payload = "";
    $$("#strains .strain").forEach((b) => b.addEventListener("click", () => { $$("#strains .strain").forEach((x) => x.classList.remove("is-active")); b.classList.add("is-active"); strain = b.dataset.strain; generate(); }));
    range.addEventListener("input", () => { vVal.textContent = range.value + "%"; range.style.setProperty("--v", range.value + "%"); });
    inp.addEventListener("input", () => { inp.value = inp.value.replace(/[^a-z0-9]/gi, "").toUpperCase(); });
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") generate(); });
    function generate() {
      const host = "$" + (inp.value.trim() || pick(P1)).toUpperCase(), c = "$" + TICKER;
      let s = pick(STRAINS[strain]).replace(/\$\{H\}/g, host).replace(/\$\{C\}/g, c).replace(/\$\{N\}/g, (Math.random() * 9000 + 1000) | 0);
      const v = +range.value;
      if (v > 60) s += `\n\nSymptoms: ${pick(SYMPTOMS)}, ${pick(SYMPTOMS)}.`;
      if (v > 85) s = s.toUpperCase() + " ☣☣☣";
      if (CFG.xHandle) s += `\n\n@${CFG.xHandle}`;
      payload = s;
      hash.textContent = "#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0").toUpperCase();
      clearTimeout(out._t); let i = 0;
      const hi = (t) => esc(t).replace(new RegExp("\\$" + TICKER, "g"), `<span class="hit">$${TICKER}</span>`);
      (function step() { i += Math.max(1, Math.round(s.length / 70)); out.innerHTML = hi(s.slice(0, i)) + (i < s.length ? '<span class="caret">█</span>' : ""); if (i < s.length) out._t = setTimeout(step, 18); })();
      burst(); Sound.infect();
      post.href = "https://x.com/intent/post?text=" + encodeURIComponent(s);
    }
    const cv = $("#petriCanvas"), ctx = cv.getContext("2d"); let W, H, cells = [], visible = false;
    const rs = () => { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); };
    rs(); addEventListener("resize", rs);
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(cv);
    function burst() { for (let i = 0, n = 20 + +range.value / 2; i < n; i++) { const a = Math.random() * 6.28, sp = rand(30, 170); cells.push({ x: W / 2, y: H / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(1.5, 4), age: 0, s: rand(4, 14), red: Math.random() < 0.2 }); } }
    for (let i = 0; i < 40; i++) cells.push({ x: Math.random() * 900, y: Math.random() * 300, vx: rand(-8, 8), vy: rand(-8, 8), life: 1e9, age: 0, s: rand(2, 6), idle: true });
    let last = performance.now();
    (function loop(now) {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!visible || !S()) return;
      ctx.clearRect(0, 0, W, H); ctx.globalCompositeOperation = "lighter";
      for (let i = cells.length - 1; i >= 0; i--) {
        const c = cells[i]; c.age += dt; if (c.age > c.life) { cells.splice(i, 1); continue; }
        c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= 0.985; c.vy *= 0.985;
        if (c.idle) { if (c.x < 0 || c.x > W) c.vx *= -1; if (c.y < 0 || c.y > H) c.vy *= -1; }
        ctx.globalAlpha = c.idle ? 0.35 : 1 - c.age / c.life; ctx.drawImage(c.red ? S().R : S().G, c.x - c.s, c.y - c.s, c.s * 2, c.s * 2);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    })(last);
    $("#labGo").addEventListener("click", generate);
    $("#labAgain").addEventListener("click", generate);
    $("#labCopy").addEventListener("click", async (e) => { if (!payload) generate(); if (await copyText(payload)) { toast("PAYLOAD COPIED. GO SPREAD IT."); flash(e.clientX, e.clientY); } });
    post.addEventListener("click", () => { if (!payload) generate(); post.href = "https://x.com/intent/post?text=" + encodeURIComponent(payload); });
  }

  /* ==========================================================================
     EASTER EGG: type "cvirus"
     ========================================================================== */
  function easterEgg() {
    let buf = "";
    const fx = $("#outbreakFx"), cv = fx.querySelector("canvas"), ctx = cv.getContext("2d");
    let running = false;
    function outbreak() {
      if (running) return; running = true;
      cv.width = innerWidth * DPR; cv.height = innerHeight * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const vs = [{ x: innerWidth / 2, y: innerHeight / 2, s: 30 }];
      fx.classList.add("is-on"); Sound.boom();
      window.dispatchEvent(new CustomEvent("cv:outbreak"));
      const t0 = performance.now();
      (function loop(now) {
        const e = now - t0;
        ctx.fillStyle = "rgba(3,8,6,.18)"; ctx.fillRect(0, 0, innerWidth, innerHeight);
        if (vs.length < 900 && e < 1800) { const n = vs.length; for (let i = 0; i < Math.min(n, 40); i++) { const p = pick(vs); vs.push({ x: p.x + rand(-80, 80), y: p.y + rand(-80, 80), s: rand(8, 30) }); } if (Math.random() < 0.4) Sound.noise(0.03, 0.03, 4000); }
        ctx.globalCompositeOperation = "lighter";
        vs.forEach((v) => { ctx.drawImage(Math.random() < 0.08 ? S().R : S().G, v.x - v.s, v.y - v.s, v.s * 2, v.s * 2); });
        ctx.globalCompositeOperation = "source-over";
        if (e < 2800) requestAnimationFrame(loop);
        else { fx.classList.remove("is-on"); setTimeout(() => { ctx.clearRect(0, 0, innerWidth, innerHeight); running = false; }, 600); }
      })(t0);
    }
    addEventListener("keydown", (e) => {
      if (e.target.closest && e.target.closest("input,textarea")) return;
      if (e.key.length !== 1) return;
      buf = (buf + e.key.toLowerCase()).slice(-6);
      if (buf === "cvirus") { buf = ""; outbreak(); }
    });
    let clicks = 0, ct;
    $(".nav__brand").addEventListener("click", () => { clicks++; clearTimeout(ct); ct = setTimeout(() => (clicks = 0), 1200); if (clicks >= 5) { clicks = 0; outbreak(); } });
  }

  function glEvents() {
    addEventListener("cv:pulse", () => { Sound.boom(); });
    addEventListener("cv:hostinfect", () => { Sound.blip(1800, 0.04, "sine", 0.02, 0.6); });
  }

  function glitchBursts() {
    if (reduce) return;
    setInterval(() => { const g = $(".hero__title .glitch"); g.classList.add("is-glitching"); setTimeout(() => g.classList.remove("is-glitching"), 260); }, 4200);
  }

  /* ==========================================================================
     INIT
     ========================================================================== */
  wireLinks();
  smooth();
  splits();
  nav();
  cursor();
  reveals();
  marquees();
  manifesto();
  sequence();
  board();
  terminal(); stats(); hostTable(); graph();
  dna(); tilt(); lab(); curve();
  easterEgg(); glEvents(); glitchBursts();
  startData();
  liveData(); setInterval(liveData, 30000);
  loader(() => {
    if (lenis) lenis.start();
    heroIn(); heroType();
    if (HAS_GSAP) ScrollTrigger.refresh();
  });
})();
