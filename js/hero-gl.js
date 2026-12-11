/* ==========================================================================
   $CVIRUS: WebGL hero
   Three.js virus with shader-displaced body, instanced spike proteins,
   orbiting spore field, host network, bloom + chromatic film pass.
   If anything here fails, js/virus.js keeps rendering the 2D fallback.
   ========================================================================== */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Group, Mesh, IcosahedronGeometry,
  ShaderMaterial, InstancedMesh, CylinderGeometry, MeshBasicMaterial, Object3D, Vector3,
  Quaternion, BufferGeometry, Float32BufferAttribute, Points, AdditiveBlending, LineSegments,
  EdgesGeometry, LineBasicMaterial, TorusGeometry, Raycaster, Vector2, Matrix4, Line,
  SphereGeometry, BackSide, InstancedBufferAttribute, DynamicDrawUsage, ACESFilmicToneMapping,
  EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, OutputPass,
} from "../vendor/three.bundle.js";

const wrap = document.getElementById("hero");
const canvas = document.getElementById("glCanvas");
const labelLayer = document.getElementById("glLabels");

function webglOK() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch { return false; }
}

if (wrap && canvas && webglOK()) init();

function init() {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PR = Math.min(devicePixelRatio || 1, 1.75);

  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(PR);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  const scene = new Scene();
  scene.background = new Color(0x030806);
  const camera = new PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0, 10);

  const TOXIC = new Color(0x9dff3c);
  const RED = new Color(0xff2a4d);
  const CYAN = new Color(0x00f0ff);

  /* ---------- noise ---------- */
  const NOISE = /* glsl */`
    vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
    vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
    vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
    vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
    float snoise(vec3 v){
      const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
      vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
      vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
      vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=mod289(i);
      vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
      float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);
      vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;
      vec4 h=1.-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
      vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));
      vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
      vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
      vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
      p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
      vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
      return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
    }`;

  /* ---------- virus group ---------- */
  const virus = new Group();
  scene.add(virus);
  const R = 1.55;

  const bodyU = {
    uTime: { value: 0 }, uPulse: { value: 0 }, uPulseT: { value: 0 },
    uHit: { value: new Vector3(0, 0, 1) }, uHeat: { value: 0 },
    uA: { value: TOXIC.clone() }, uC: { value: CYAN.clone() }, uR: { value: RED.clone() },
  };
  const bodyMat = new ShaderMaterial({
    uniforms: bodyU,
    vertexShader: /* glsl */`
      uniform float uTime, uPulse, uPulseT; uniform vec3 uHit;
      varying vec3 vN; varying vec3 vP; varying vec3 vView; varying float vNz; varying float vWave;
      ${NOISE}
      void main(){
        vec3 dir = normalize(position);
        float n  = snoise(dir*1.5 + vec3(0., uTime*.22, 0.));
        float n2 = snoise(dir*4.2 - uTime*.35);
        float d = n*.13 + n2*.045;
        float dist = distance(dir, normalize(uHit));
        float wave = sin(dist*16. - uPulseT*12.) * exp(-dist*1.8) * uPulse;
        d += wave*.16;
        vec3 p = position + normal*d;
        vNz = n; vWave = wave; vP = p;
        vec4 mv = modelViewMatrix*vec4(p,1.);
        vView = -mv.xyz;
        vN = normalize(normalMatrix*normal);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uHeat; uniform vec3 uA, uC, uR;
      varying vec3 vN; varying vec3 vP; varying vec3 vView; varying float vNz; varying float vWave;
      ${NOISE}
      void main(){
        vec3 V = normalize(vView);
        float fres = pow(1. - max(dot(normalize(vN), V), 0.), 2.4);
        float n = snoise(vP*2.6 + uTime*.18);
        float veins = pow(1. - abs(n), 12.);
        float cells = smoothstep(.55, .75, snoise(vP*6.5 - uTime*.1));
        float band = smoothstep(.05, 0., abs(fract(vP.y*.32 - uTime*.12) - .5));
        vec3 base = mix(vec3(.004,.03,.006), uA*.16, smoothstep(-.5,.7,vNz));
        vec3 col = base;
        col += uA * veins * 1.1;
        col += uA * cells * .12;
        col += mix(uA, vec3(1.), .15) * fres * 1.05;
        col += uC * band * .45;
        col += uR * max(vWave, 0.) * 2.5;
        col *= 1. + uHeat*.35;
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  const body = new Mesh(new IcosahedronGeometry(R, reduce ? 24 : 48), bodyMat);
  virus.add(body);

  // inner glow halo
  const halo = new Mesh(
    new SphereGeometry(R * 1.32, 48, 48),
    new ShaderMaterial({
      side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uA: { value: TOXIC } },
      vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vV=-mv.xyz; vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 uA; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(max(dot(normalize(vN), normalize(vV)), 0.), 3.); gl_FragColor = vec4(uA*f*.16, f); }`,
    })
  );
  virus.add(halo);

  /* ---------- spike proteins (instanced) ---------- */
  const SPIKES = 72;
  const dirs = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < SPIKES; i++) {
    const y = 1 - (i / (SPIKES - 1)) * 2, r = Math.sqrt(1 - y * y), t = golden * i;
    dirs.push({
      d: new Vector3(Math.cos(t) * r, y, Math.sin(t) * r),
      len: 0.55 + Math.random() * 0.18, ph: Math.random() * 6.28,
      red: Math.random() < 0.16,
    });
  }
  const stalkGeo = new CylinderGeometry(0.018, 0.05, 1, 6, 1, true);
  stalkGeo.translate(0, 0.5, 0);
  const stalks = new InstancedMesh(stalkGeo, new MeshBasicMaterial({ color: new Color(0.16, 0.45, 0.08) }), SPIKES);
  const headGeo = new IcosahedronGeometry(0.085, 1);
  const heads = new InstancedMesh(headGeo, new MeshBasicMaterial({ color: 0xffffff }), SPIKES);
  const headCol = new Float32Array(SPIKES * 3);
  dirs.forEach((s, i) => {
    const c = s.red ? [1.6, 0.18, 0.32] : [0.55, 1.35, 0.22];
    headCol.set(c, i * 3);
  });
  heads.instanceColor = new InstancedBufferAttribute(headCol, 3);
  stalks.instanceMatrix.setUsage(DynamicDrawUsage);
  heads.instanceMatrix.setUsage(DynamicDrawUsage);
  virus.add(stalks, heads);

  const dummy = new Object3D();
  const UP = new Vector3(0, 1, 0);
  const q = new Quaternion();
  function updateSpikes(t, energy) {
    for (let i = 0; i < SPIKES; i++) {
      const s = dirs[i];
      const wob = Math.sin(t * 1.8 + s.ph) * 0.07;
      const len = s.len * (1 + wob + energy * 0.25);
      const base = s.d.clone().multiplyScalar(R * 0.96);
      q.setFromUnitVectors(UP, s.d);
      dummy.position.copy(base); dummy.quaternion.copy(q); dummy.scale.set(1, len, 1);
      dummy.updateMatrix(); stalks.setMatrixAt(i, dummy.matrix);
      dummy.position.copy(s.d).multiplyScalar(R * 0.96 + len);
      const hs = 1 + Math.sin(t * 3 + s.ph) * 0.15 + energy * 0.5;
      dummy.scale.set(hs, hs * 0.75, hs);
      dummy.updateMatrix(); heads.setMatrixAt(i, dummy.matrix);
    }
    stalks.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
  }

  /* ---------- containment shell ---------- */
  const shell = new LineSegments(
    new EdgesGeometry(new IcosahedronGeometry(R * 1.75, 1)),
    new LineBasicMaterial({ color: new Color(0.3, 0.9, 0.15), transparent: true, opacity: 0.12, blending: AdditiveBlending, depthWrite: false })
  );
  scene.add(shell);

  const rings = [];
  for (let i = 0; i < 3; i++) {
    const m = new Mesh(
      new TorusGeometry(R * (2.1 + i * 0.45), 0.006, 6, 220),
      new MeshBasicMaterial({ color: i === 1 ? new Color(0, 0.8, 0.95) : new Color(0.4, 1.1, 0.18), transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false })
    );
    m.rotation.set(Math.PI / 2 + (i - 1) * 0.35, i * 0.6, 0);
    rings.push(m); scene.add(m);
  }

  /* ---------- spore field ---------- */
  const COUNT = reduce ? 1500 : 4200;
  const pos = new Float32Array(COUNT * 3), col = new Float32Array(COUNT * 3);
  const size = new Float32Array(COUNT), speed = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const disk = Math.random() < 0.7;
    const r = disk ? 2.6 + Math.pow(Math.random(), 1.6) * 6 : 2.4 + Math.random() * 4;
    const a = Math.random() * Math.PI * 2;
    const y = disk ? (Math.random() - 0.5) * 0.5 * (r * 0.25) : (Math.random() - 0.5) * r * 1.4;
    pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
    const c = Math.random() < 0.12 ? CYAN : Math.random() < 0.05 ? RED : TOXIC;
    col.set([c.r, c.g, c.b], i * 3);
    size[i] = 0.5 + Math.pow(Math.random(), 2.0) * 2.0;
    speed[i] = (0.05 + Math.random() * 0.15) * (3 / r);
  }
  const pGeo = new BufferGeometry();
  pGeo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  pGeo.setAttribute("aColor", new Float32BufferAttribute(col, 3));
  pGeo.setAttribute("aSize", new Float32BufferAttribute(size, 1));
  pGeo.setAttribute("aSpeed", new Float32BufferAttribute(speed, 1));
  const pU = { uTime: { value: 0 }, uExplode: { value: 0 }, uPR: { value: PR } };
  const spores = new Points(pGeo, new ShaderMaterial({
    uniforms: pU, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aSize; attribute float aSpeed; attribute vec3 aColor;
      uniform float uTime, uExplode, uPR; varying vec3 vC; varying float vA;
      void main(){
        vec3 p = position;
        float a = uTime*aSpeed; float c = cos(a), s = sin(a);
        p.xz = mat2(c,-s,s,c)*p.xz;
        p.y += sin(uTime*.6 + position.x*1.7)*.08;
        p *= 1. + uExplode*1.8;
        vec4 mv = modelViewMatrix*vec4(p,1.);
        gl_PointSize = aSize*uPR*(26./-mv.z);
        gl_Position = projectionMatrix*mv;
        vC = aColor; vA = 1. - uExplode*.5;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vC; varying float vA;
      void main(){
        float d = length(gl_PointCoord-.5);
        float a = smoothstep(.5, 0., d);
        gl_FragColor = vec4(vC*a*.75, a*vA);
      }`,
  }));
  scene.add(spores);

  /* ---------- host network ---------- */
  const HOSTS = ["PEPE9", "WIFHAT", "GROK4", "BONKER", "CATDAD", "MOONLY", "NPC", "FROGZ", "DOGE2", "SIGMA"];
  const hostGeo = new IcosahedronGeometry(0.06, 1);
  const hosts = HOSTS.map((name, i) => {
    const m = new Mesh(hostGeo, new MeshBasicMaterial({ color: new Color(0.6, 1.8, 0.3) }));
    scene.add(m);
    const lineGeo = new BufferGeometry();
    lineGeo.setAttribute("position", new Float32BufferAttribute(new Float32Array(6), 3));
    const line = new Line(lineGeo, new LineBasicMaterial({ color: new Color(2.2, 0.2, 0.4), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
    scene.add(line);
    const el = document.createElement("div");
    el.className = "gl-label";
    el.innerHTML = `<i></i><span>$${name}</span><em>CLEAN</em>`;
    labelLayer && labelLayer.appendChild(el);
    return {
      name, m, line, el,
      a: (i / HOSTS.length) * Math.PI * 2, r: 2.6 + Math.random() * 0.8,
      tilt: (Math.random() - 0.5) * 0.9, sp: 0.06 + Math.random() * 0.06,
      hit: 0, next: 1.5 + i * 1.1 + Math.random() * 3, infected: false,
    };
  });

  /* ---------- post-processing ---------- */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.7, 0.5, 0.42);
  composer.addPass(bloom);
  const film = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAmt: { value: 0.035 }, uGlitch: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tDiffuse; uniform float uTime, uAmt, uGlitch; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        vec2 uv = vUv;
        float row = floor(uv.y*60.);
        float g = step(1. - uGlitch*.25, h(vec2(row, floor(uTime*24.))));
        uv.x += g*(h(vec2(row, uTime))-.5)*.08*uGlitch;
        vec2 d = uv-.5; float r = dot(d,d);
        vec2 off = d*r*(uAmt + uGlitch*.25);
        vec3 c;
        c.r = texture2D(tDiffuse, uv+off).r;
        c.g = texture2D(tDiffuse, uv).g;
        c.b = texture2D(tDiffuse, uv-off).b;
        c += (h(uv*vec2(1920.,1080.) + fract(uTime)*100.) - .5)*.045;
        c *= 1. - r*.85;
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  composer.addPass(film);
  composer.addPass(new OutputPass());

  /* ---------- layout ---------- */
  let W = 1, H = 1, layoutX = 0, layoutY = 0, baseScale = 1;
  function resize() {
    const r = wrap.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    renderer.setSize(W, H, false);
    composer.setSize(W, H);
    bloom.resolution.set(W, H);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    const aspect = W / H;
    if (aspect > 1.25) { layoutX = Math.min(3.4, 1.55 * aspect); layoutY = 0; baseScale = 1; }
    else { layoutX = 0; layoutY = 2.05; baseScale = 0.52; }
  }
  addEventListener("resize", resize);
  resize();

  /* ---------- interaction ---------- */
  const mouse = new Vector2(0, 0), mouseT = new Vector2(0, 0);
  const ray = new Raycaster();
  const ndc = new Vector2();
  let hovering = false;
  addEventListener("pointermove", (e) => {
    mouseT.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    if (scrollP < 0.6) {
      ray.setFromCamera(ndc, camera);
      const h = ray.intersectObject(body).length > 0;
      if (h !== hovering) {
        hovering = h;
        document.getElementById("cursor")?.classList.toggle("is-virus", h);
        canvas.dataset.hover = h ? "1" : "";
      }
    }
  });
  const inv = new Matrix4();
  let heat = 0, glitch = 0;
  function pulseAt(clientX, clientY, force = 1) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(body)[0];
    if (!hit) return false;
    inv.copy(body.matrixWorld).invert();
    bodyU.uHit.value.copy(hit.point).applyMatrix4(inv);
    bodyU.uPulse.value = force;
    bodyU.uPulseT.value = 0;
    heat = 1; glitch = 0.9;
    window.dispatchEvent(new CustomEvent("cv:pulse"));
    return true;
  }
  canvas.addEventListener("click", (e) => pulseAt(e.clientX, e.clientY));
  window.addEventListener("cv:outbreak", () => { heat = 1.5; glitch = 1.4; bodyU.uPulse.value = 1.4; bodyU.uPulseT.value = 0; });

  /* ---------- visibility + scroll ---------- */
  let visible = true, scrollP = 0;
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(wrap);
  function readScroll() {
    const r = wrap.getBoundingClientRect();
    scrollP = Math.min(1, Math.max(0, -r.top / (r.height * 0.9)));
  }
  addEventListener("scroll", readScroll, { passive: true });
  readScroll();

  /* ---------- labels ---------- */
  const tmp = new Vector3();
  function placeLabel(h) {
    tmp.copy(h.m.position).project(camera);
    const x = (tmp.x * 0.5 + 0.5) * W, y = (-tmp.y * 0.5 + 0.5) * H;
    const behind = h.m.position.z < -0.5;
    h.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    h.el.style.opacity = (behind ? 0.25 : 0.9) * (1 - scrollP * 1.5) + h.hit * 0.4;
  }

  /* ---------- loop ---------- */
  window.CV_GL_ACTIVE = true;
  document.documentElement.classList.add("has-gl");
  let t = 0, last = performance.now();
  const center = new Vector3();

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible || document.hidden) return;
    t += dt * (reduce ? 0.4 : 1);

    mouse.lerp(mouseT, 0.05);
    heat *= 0.96; glitch *= 0.9;
    bodyU.uPulse.value *= 0.975;
    bodyU.uPulseT.value += dt;
    bodyU.uTime.value = t;
    bodyU.uHeat.value = heat + scrollP * 0.3;
    pU.uTime.value = t;
    pU.uExplode.value = scrollP;
    film.uniforms.uTime.value = t;
    film.uniforms.uGlitch.value = glitch + scrollP * 0.15;
    bloom.strength = 0.62 + heat * 0.5 + scrollP * 0.25;

    const s = baseScale * (1 + scrollP * 1.1) * (1 + Math.sin(t * 1.4) * 0.012);
    virus.scale.setScalar(s);
    virus.position.set(layoutX * (1 - scrollP * 0.6), layoutY + scrollP * 0.5, scrollP * 2.2);
    virus.rotation.y += dt * (0.18 + scrollP * 1.2 + heat * 0.8);
    virus.rotation.x += (mouse.y * 0.35 - 0.15 - virus.rotation.x) * 0.05;
    virus.rotation.z += (-mouse.x * 0.15 - virus.rotation.z) * 0.05;

    shell.position.copy(virus.position);
    shell.scale.setScalar(s * (1 + scrollP * 0.5));
    shell.rotation.y -= dt * 0.08; shell.rotation.x += dt * 0.03;
    shell.material.opacity = 0.16 + heat * 0.3;

    rings.forEach((m, i) => {
      m.position.copy(virus.position);
      m.scale.setScalar(s * (1 + scrollP * 0.8));
      m.rotation.z += dt * (0.1 + i * 0.05) * (i % 2 ? -1 : 1);
      m.material.opacity = 0.45 * (1 - scrollP);
    });

    spores.position.copy(virus.position);
    spores.scale.setScalar(baseScale);
    spores.rotation.x = 0.35 + mouse.y * 0.1;
    spores.rotation.z = -0.15 + mouse.x * 0.08;

    updateSpikes(t, heat);

    // hosts
    center.copy(virus.position);
    for (const h of hosts) {
      h.a += h.sp * dt;
      h.next -= dt;
      if (h.next <= 0) {
        h.hit = 1; h.next = 6 + Math.random() * 10; h.infected = true;
        h.el.classList.add("is-hit", "is-infected");
        h.el.querySelector("em").textContent = "INFECTED";
        setTimeout(() => h.el.classList.remove("is-hit"), 1400);
        window.dispatchEvent(new CustomEvent("cv:hostinfect", { detail: h.name }));
      }
      h.hit = Math.max(0, h.hit - dt * 0.7);
      const r = h.r * baseScale * (1 + scrollP * 0.8);
      h.m.position.set(
        center.x + Math.cos(h.a) * r,
        center.y + Math.sin(h.a * 1.3) * h.tilt * r * 0.4 + Math.sin(h.a) * 0.35 * r * 0.3,
        center.z + Math.sin(h.a) * r * 0.75
      );
      const hs = 1 + h.hit * 2.5;
      h.m.scale.setScalar(hs);
      h.m.material.color.setRGB(h.infected ? 0.6 + h.hit * 1.8 : 0.5, h.infected ? 1.8 - h.hit * 1.6 : 1.4, h.infected ? 0.3 + h.hit * 0.2 : 0.3);
      const arr = h.line.geometry.attributes.position.array;
      arr[0] = center.x; arr[1] = center.y; arr[2] = center.z;
      const k = Math.min(1, (1 - h.hit) * 2.5);
      arr[3] = center.x + (h.m.position.x - center.x) * k;
      arr[4] = center.y + (h.m.position.y - center.y) * k;
      arr[5] = center.z + (h.m.position.z - center.z) * k;
      h.line.geometry.attributes.position.needsUpdate = true;
      h.line.material.opacity = h.hit;
      placeLabel(h);
    }

    camera.position.x += (mouse.x * 0.35 - camera.position.x) * 0.04;
    camera.position.y += (-mouse.y * 0.25 - camera.position.y) * 0.04;
    camera.lookAt(layoutX * 0.25 * (1 - scrollP), layoutY * 0.4, 0);

    canvas.style.opacity = String((W < 700 ? 0.8 : 1) * (1 - Math.max(0, scrollP - 0.35) * 1.8));
    composer.render();
  }
  requestAnimationFrame(frame);
}
