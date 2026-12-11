/* ==========================================================================
   $CVIRUS: hero 3D virus + background particle field
   Pure canvas 2D with a hand-rolled 3D projection. No dependencies.
   ========================================================================== */
(function () {
  "use strict";

  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2;

  /* ---------- glow sprite cache ---------- */
  function makeSprite(r, g, b, size) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const x = c.getContext("2d");
    const grd = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grd.addColorStop(0, `rgba(255,255,255,1)`);
    grd.addColorStop(0.18, `rgba(${r},${g},${b},0.95)`);
    grd.addColorStop(0.45, `rgba(${r},${g},${b},0.25)`);
    grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
    x.fillStyle = grd;
    x.fillRect(0, 0, size, size);
    return c;
  }
  const SPR_G = makeSprite(157, 255, 60, 64);
  const SPR_R = makeSprite(255, 42, 77, 64);
  const SPR_C = makeSprite(0, 240, 255, 64);
  window.CV_SPRITES = { G: SPR_G, R: SPR_R, C: SPR_C };

  /* ---------- math ---------- */
  function fibSphere(n) {
    const pts = [];
    const phi = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const t = phi * i;
      pts.push([Math.cos(t) * r, y, Math.sin(t) * r]);
    }
    return pts;
  }
  function rot(p, ax, ay) {
    let [x, y, z] = p;
    let c = Math.cos(ay), s = Math.sin(ay);
    let x1 = x * c - z * s, z1 = x * s + z * c;
    c = Math.cos(ax); s = Math.sin(ax);
    let y1 = y * c - z1 * s, z2 = y * s + z1 * c;
    return [x1, y1, z2];
  }

  /* ==========================================================================
     HERO VIRUS
     ========================================================================== */
  const hero = document.getElementById("virusCanvas");
  if (hero) {
    const ctx = hero.getContext("2d");
    let W = 0, H = 0, R = 0, CX = 0, CY = 0;

    const surface = fibSphere(reduce ? 380 : 760).map((p) => ({ p, j: Math.random() }));
    const spikes = fibSphere(46).map((p) => ({ p, len: 0.42 + Math.random() * 0.12, ph: Math.random() * TAU }));
    const membrane = fibSphere(160);
    const orbiters = Array.from({ length: 140 }, () => ({
      a: Math.random() * TAU,
      inc: (Math.random() - 0.5) * 2.2,
      r: 1.55 + Math.random() * 0.9,
      sp: (0.08 + Math.random() * 0.25) * (Math.random() < 0.5 ? -1 : 1),
      s: 0.4 + Math.random() * 1.2,
    }));
    const HOSTS = ["$PEPE9", "$WIFHAT", "$GROK4", "$BONKER", "$CATDAD", "$MOONLY", "$NPC", "$TRUMPY", "$FROGZ", "$DOGE2"];
    const hosts = HOSTS.map((name, i) => ({
      name,
      a: (i / HOSTS.length) * TAU + Math.random() * 0.4,
      inc: (Math.random() - 0.5) * 1.3,
      r: 1.9 + Math.random() * 0.45,
      sp: 0.05 + Math.random() * 0.05,
      hit: 0,
      next: 2 + Math.random() * 8,
    }));

    let ax = -0.25, ay = 0, tAx = -0.25, tAy = 0, mx = 0, my = 0, t = 0, last = performance.now();
    let visible = true;

    function resize() {
      const r = hero.getBoundingClientRect();
      W = r.width; H = r.height;
      hero.width = W * DPR; hero.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const wide = W > 1100;
      R = Math.min(W, H) * (wide ? 0.2 : 0.22);
      CX = wide ? W * 0.62 : W * 0.5;
      CY = wide ? H * 0.5 : H * 0.3;
    }
    window.addEventListener("resize", resize);
    resize();

    window.addEventListener("pointermove", (e) => {
      mx = (e.clientX / window.innerWidth) * 2 - 1;
      my = (e.clientY / window.innerHeight) * 2 - 1;
    });

    new IntersectionObserver((en) => { visible = en[0].isIntersecting; }).observe(hero);

    const FOV = 4.6;
    function proj(v, scale) {
      const z = v[2] + FOV;
      const k = FOV / z;
      return [CX + v[0] * scale * k, CY + v[1] * scale * k, k, v[2]];
    }

    function frame(now) {
      if (window.CV_GL_ACTIVE) return; // WebGL hero took over
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      t += dt;

      ay += dt * (reduce ? 0.05 : 0.22);
      tAx = -0.25 + my * 0.35;
      tAy = mx * 0.5;
      const AX = ax + (tAx - ax) * 0.04; ax = AX;
      const AY = ay + tAy;
      const breathe = 1 + Math.sin(t * 1.6) * 0.025;

      ctx.clearRect(0, 0, W, H);

      // aura
      const aura = ctx.createRadialGradient(CX, CY, R * 0.4, CX, CY, R * 2.6);
      aura.addColorStop(0, "rgba(157,255,60,0.16)");
      aura.addColorStop(0.5, "rgba(157,255,60,0.04)");
      aura.addColorStop(1, "rgba(157,255,60,0)");
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, W, H);

      // orbital rings
      ctx.save();
      ctx.translate(CX, CY);
      ctx.strokeStyle = "rgba(157,255,60,0.12)";
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate(t * (0.1 + i * 0.05) * (i % 2 ? -1 : 1) + i);
        ctx.scale(1, 0.32 + i * 0.08);
        ctx.setLineDash(i === 1 ? [2, 10] : [40, 14, 4, 14]);
        ctx.beginPath();
        ctx.arc(0, 0, R * (1.9 + i * 0.35), 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      ctx.setLineDash([]);

      // collect drawables for z-sorting
      const items = [];

      // hosts (orbiting infected coins)
      for (const h of hosts) {
        h.a += h.sp * dt;
        h.next -= dt;
        if (h.next <= 0) { h.hit = 1; h.next = 4 + Math.random() * 9; }
        h.hit = Math.max(0, h.hit - dt * 0.6);
        const base = [Math.cos(h.a) * h.r, Math.sin(h.inc) * Math.sin(h.a) * h.r * 0.6, Math.sin(h.a) * h.r];
        const v = rot(base, AX * 0.4, 0);
        items.push({ type: "host", v, h });
      }

      // orbiters (particles)
      for (const o of orbiters) {
        o.a += o.sp * dt;
        const base = [Math.cos(o.a) * o.r, Math.sin(o.a * 2 + o.inc) * 0.4 * o.inc, Math.sin(o.a) * o.r];
        items.push({ type: "orb", v: rot(base, AX * 0.5 + o.inc * 0.3, AY * 0.2), o });
      }

      // spikes
      for (const s of spikes) {
        const pulse = 1 + Math.sin(t * 2 + s.ph) * 0.05;
        const a = rot(s.p, AX, AY);
        const tip = rot([s.p[0] * (1 + s.len * pulse), s.p[1] * (1 + s.len * pulse), s.p[2] * (1 + s.len * pulse)], AX, AY);
        items.push({ type: "spike", a, v: tip, s });
      }

      // surface points
      for (const sp of surface) {
        const n = 1 + Math.sin(t * 3 + sp.j * 20) * 0.015;
        items.push({ type: "dot", v: rot([sp.p[0] * n, sp.p[1] * n, sp.p[2] * n], AX, AY), j: sp.j });
      }

      items.sort((a, b) => b.v[2] - a.v[2]);

      const scale = R * breathe;

      // back membrane mesh
      ctx.strokeStyle = "rgba(157,255,60,0.07)";
      ctx.beginPath();
      const mProj = membrane.map((p) => proj(rot(p, AX, AY), scale * 0.98));
      for (let i = 0; i < mProj.length; i++) {
        for (let j = i + 1; j < Math.min(mProj.length, i + 12); j++) {
          const a = mProj[i], b = mProj[j];
          if (a[3] < 0 && b[3] < 0) continue;
          const dx = a[0] - b[0], dy = a[1] - b[1];
          if (dx * dx + dy * dy < (R * 0.32) ** 2) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
        }
      }
      ctx.stroke();

      // body core gradient
      const core = ctx.createRadialGradient(CX - R * 0.3, CY - R * 0.35, R * 0.1, CX, CY, R * 1.05);
      core.addColorStop(0, "rgba(220,255,170,0.35)");
      core.addColorStop(0.45, "rgba(80,170,30,0.22)");
      core.addColorStop(1, "rgba(10,40,5,0.05)");

      let coreDrawn = false;
      ctx.globalCompositeOperation = "lighter";

      for (const it of items) {
        if (!coreDrawn && it.v[2] < 0) {
          ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = core;
          ctx.beginPath();
          ctx.arc(CX, CY, scale * (FOV / (FOV)) * 0.98, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = "rgba(157,255,60,0.35)";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.globalCompositeOperation = "lighter";
          coreDrawn = true;
        }
        const front = it.v[2] < 0;
        if (it.type === "dot") {
          const p = proj(it.v, scale);
          const s = (front ? 5 : 3) * p[2];
          ctx.globalAlpha = front ? 0.55 + it.j * 0.4 : 0.14;
          ctx.drawImage(SPR_G, p[0] - s, p[1] - s, s * 2, s * 2);
        } else if (it.type === "spike") {
          const a = proj(it.a, scale), b = proj(it.v, scale);
          ctx.globalAlpha = front ? 0.95 : 0.25;
          ctx.strokeStyle = front ? "rgba(190,255,120,0.9)" : "rgba(157,255,60,0.5)";
          ctx.lineWidth = (front ? 2.6 : 1.4) * b[2];
          ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
          const s = (front ? 16 : 10) * b[2];
          ctx.drawImage(it.s.p[1] > 0.6 ? SPR_R : SPR_G, b[0] - s, b[1] - s, s * 2, s * 2);
        } else if (it.type === "orb") {
          const p = proj(it.v, scale);
          const s = 3.2 * it.o.s * p[2];
          ctx.globalAlpha = 0.35 + (front ? 0.4 : 0);
          ctx.drawImage(SPR_C, p[0] - s, p[1] - s, s * 2, s * 2);
        } else if (it.type === "host") {
          const p = proj(it.v, scale);
          const h = it.h;
          ctx.globalAlpha = 0.25 + h.hit * 0.75;
          // infection beam
          if (h.hit > 0) {
            const grd = ctx.createLinearGradient(CX, CY, p[0], p[1]);
            grd.addColorStop(0, "rgba(157,255,60,0)");
            grd.addColorStop(1, `rgba(255,42,77,${h.hit})`);
            ctx.strokeStyle = grd;
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(CX, CY); ctx.lineTo(p[0], p[1]); ctx.stroke();
            // packet travelling the beam
            const k = 1 - h.hit;
            const px = CX + (p[0] - CX) * Math.min(1, k * 2.2), py = CY + (p[1] - CY) * Math.min(1, k * 2.2);
            ctx.globalAlpha = h.hit;
            ctx.drawImage(SPR_G, px - 8, py - 8, 16, 16);
          }
          const s = (8 + h.hit * 18) * p[2];
          ctx.globalAlpha = 0.5 + h.hit * 0.5;
          ctx.drawImage(h.hit > 0.05 ? SPR_R : SPR_G, p[0] - s, p[1] - s, s * 2, s * 2);
          if (W < 700) { continue; }
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = (it.v[2] < 0 ? 0.45 : 0.18) + h.hit * 0.55;
          ctx.font = `600 ${Math.round(9 + Math.min(p[2], 1.4) * 2)}px JetBrains Mono, monospace`;
          ctx.fillStyle = h.hit > 0.05 ? "#ff6a82" : "#9dff3c";
          ctx.fillText(h.name + (h.hit > 0.05 ? "  [INFECTED]" : ""), p[0] + 10, p[1] - 8);
          // little bracket
          ctx.strokeStyle = ctx.fillStyle;
          ctx.lineWidth = 1;
          ctx.strokeRect(p[0] - 6, p[1] - 6, 12, 12);
          ctx.globalCompositeOperation = "lighter";
        }
      }
      if (!coreDrawn) {
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = core;
        ctx.beginPath(); ctx.arc(CX, CY, scale * 0.98, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";

      // targeting reticle
      ctx.strokeStyle = "rgba(157,255,60,0.5)";
      ctx.lineWidth = 1;
      const rr = R * 1.62;
      for (let i = 0; i < 4; i++) {
        const a0 = i * (TAU / 4) + t * 0.3;
        ctx.beginPath(); ctx.arc(CX, CY, rr, a0, a0 + 0.35); ctx.stroke();
      }
      if (W < 700) return;
      ctx.fillStyle = "rgba(157,255,60,0.7)";
      ctx.font = "600 10px JetBrains Mono, monospace";
      ctx.fillText(`CV-01 // ${(t * 13.37 % 100).toFixed(2)} μm`, CX + rr * 0.72, CY - rr * 0.72);
      ctx.fillText(`ROT ${(AY % TAU).toFixed(3)} rad`, CX + rr * 0.72, CY - rr * 0.72 + 14);
    }
    requestAnimationFrame(frame);
  }

  /* ==========================================================================
     BACKGROUND SPORE FIELD
     ========================================================================== */
  const bg = document.getElementById("bgCanvas");
  if (bg) {
    const ctx = bg.getContext("2d");
    let W, H;
    const N = reduce ? 30 : 90;
    const spores = [];
    let mouse = { x: -999, y: -999 };

    function resize() {
      W = window.innerWidth; H = window.innerHeight;
      bg.width = W * DPR; bg.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });

    for (let i = 0; i < N; i++) {
      spores.push({
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.25, vy: -0.05 - Math.random() * 0.25,
        r: 0.6 + Math.random() * 2.2, red: Math.random() < 0.08,
      });
    }

    let scrollY = window.scrollY;
    window.addEventListener("scroll", () => { scrollY = window.scrollY; }, { passive: true });
    let lastScroll = scrollY;

    function loop() {
      requestAnimationFrame(loop);
      const ds = scrollY - lastScroll; lastScroll = scrollY;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      for (const s of spores) {
        s.x += s.vx; s.y += s.vy - ds * 0.15 * s.r * 0.3;
        const dx = s.x - mouse.x, dy = s.y - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < 14000) { const f = (14000 - d2) / 14000 * 1.4; s.x += dx / Math.sqrt(d2 + 1) * f; s.y += dy / Math.sqrt(d2 + 1) * f; }
        if (s.y < -10) s.y = H + 10; if (s.y > H + 10) s.y = -10;
        if (s.x < -10) s.x = W + 10; if (s.x > W + 10) s.x = -10;
        const sz = s.r * 5;
        ctx.globalAlpha = 0.5;
        ctx.drawImage(s.red ? SPR_R : SPR_G, s.x - sz, s.y - sz, sz * 2, sz * 2);
      }
      // links
      ctx.globalAlpha = 1;
      ctx.lineWidth = 0.6;
      for (let i = 0; i < spores.length; i++) {
        for (let j = i + 1; j < spores.length; j++) {
          const a = spores[i], b = spores[j];
          const dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
          if (d2 < 9000) {
            ctx.strokeStyle = `rgba(157,255,60,${0.12 * (1 - d2 / 9000)})`;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
      }
      ctx.globalCompositeOperation = "source-over";
    }
    loop();
  }
})();
