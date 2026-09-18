/* ============================================================
   $RAGEBAIT — site config + interactions
   Edit the CONFIG block and nothing else needs touching.
   ============================================================ */
const CONFIG = {
  xHandle: "ragebait",                 // without the @
  contractAddress: "",                 // paste CA here when live; empty shows "COMING SOON"
  buyUrl: "",                          // e.g. a pump.fun / dex link; empty falls back to X
};

/* The bait. Deliberately dumb, deliberately harmless. */
const BAIT = [
  "cereal is a soup. i will not be taking questions.",
  "hot take: the moon landing was real but it was mid",
  "if you put your shoes on before your pants you're a threat to society",
  "pineapple belongs on pizza AND in the water supply",
  "water is not wet. blocked if you argue.",
  "the second monitor is a cry for help",
  "GTA 6 will release before your favorite coin hits ATH",
  "buying the dip is just DCA for people who panic",
  "a hotdog is a taco. a taco is a sandwich. the sandwich is a lie.",
  "dogs are just cats that try too hard",
  "'gm' is a psyop and you're all in on it",
  "nobody actually likes coffee. you like being awake.",
  "the best crypto wallet is a napkin with the seed phrase on it",
  "if your favorite movie has a sequel it was never that good",
  "the ocean is overrated. it's just big water with sand.",
  "diamond hands is a medical condition and you should see someone",
  "i've never read a whitepaper and i never will. still up 400%.",
  "cold pizza is better than hot pizza. sorry to the establishment.",
  "wearing socks to bed is a red flag. wearing shoes is a green flag.",
  "airdrops are just gifts for people who click links",
  "the pyramid was ahead of its time. the scheme was fine. the marketing was bad.",
  "sunsets are mid. the sun does it every day. where's the effort.",
  "you don't 'hodl'. you just forgot your password.",
  "the best wallet security is having nothing worth stealing. speaking from experience.",
  "chess is just checkers for people who hate fun",
  "i've never lost money in crypto. i've only ever been 'early'.",
  "iced coffee in winter isn't brave it's stupid",
  "'i called it' — you also called the other 40 things that didn't happen",
  "ketchup on eggs is a personality trait and a crime",
  "the best time to buy was yesterday. the second best time is to ask me and do the opposite.",
];

const THOUGHTS = [
  "hmm… what if I said pineapple belongs on everything",
  "what if cereal… is a soup",
  "they're going to be SO mad",
  "one more post. just one more.",
  "interesting.",
  "ok but what if the moon is a psyop",
  "delete it? no. double down.",
  "'ratio' isn't an argument, Kevin",
];

const TICKER = [
  "Cereal is a soup",
  "Water is not wet",
  "Dogs are just cats that try too hard",
  "GM is a psyop",
  "Cold pizza > hot pizza",
  "You don't hodl, you forgot your password",
  "Hot take: the moon is mid",
  "Blocked if you argue",
  "Interesting.",
  "A hotdog is a taco",
  "Buying the dip is panic DCA",
  "Sunsets are overrated",
];

/* ---------- helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];
const fmt = (n) => n.toLocaleString("en-US");

function toast(msg) {
  const t = $("[data-toast]");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), 1800);
}

async function copy(text, okMsg) {
  try {
    await navigator.clipboard.writeText(text);
    toast(okMsg);
  } catch {
    toast("Couldn't copy. Do it the old way.");
  }
}

/* ---------- wire up config ---------- */
function applyConfig() {
  const xUrl = `https://x.com/${CONFIG.xHandle}`;
  $$("[data-x-link]").forEach((a) => (a.href = xUrl));
  $$("[data-buy-link]").forEach((a) => (a.href = CONFIG.buyUrl || xUrl));
  $$("[data-x-handle]").forEach((el) => (el.textContent = `@${CONFIG.xHandle}`));

  const ca = $("[data-ca]");
  ca.textContent = CONFIG.contractAddress || "COMING SOON";
  $("[data-copy-ca]").addEventListener("click", () => {
    if (!CONFIG.contractAddress) return toast("No CA yet. Patience, chimp.");
    copy(CONFIG.contractAddress, "CA copied. Don't lose it.");
  });

  $("[data-year]").textContent = new Date().getFullYear();
}

/* ---------- nav ---------- */
function nav() {
  const toggle = $(".nav-toggle");
  const links = $(".nav-links");
  toggle.addEventListener("click", () => {
    const open = links.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  links.addEventListener("click", (e) => {
    if (e.target.tagName === "A") links.classList.remove("open");
  });
}

/* ---------- ticker ---------- */
function ticker() {
  const track = $("[data-ticker]");
  const items = [...TICKER, ...TICKER]; // duplicated so the loop is seamless
  track.innerHTML = items.map((t) => `<span>${t}</span>`).join("");
}

/* ---------- thought bubble ---------- */
function thoughts() {
  const b = $("[data-thought]");
  let i = 0;
  setInterval(() => {
    b.classList.add("swap");
    setTimeout(() => {
      i = (i + 1) % THOUGHTS.length;
      b.textContent = THOUGHTS[i];
      b.classList.remove("swap");
    }, 260);
  }, 4200);
}

/* ---------- counters + reveal on scroll ---------- */
function countUp(el) {
  const target = Number(el.dataset.count || 0);
  const suffix = el.dataset.suffix || "";
  const dur = 1600;
  const start = performance.now();
  const tick = (now) => {
    const p = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(Math.round(target * eased)) + suffix;
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function observe() {
  // reveal cards
  $$(".step, .stat, .tok, .phase, details, .gen, .section-head").forEach((el) => el.classList.add("reveal"));
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("in");
        $$("[data-count]", e.target).forEach((n) => {
          if (!n.dataset.done) { n.dataset.done = "1"; countUp(n); }
        });
        io.unobserve(e.target);
      });
    },
    { threshold: 0.2 }
  );
  $$(".reveal, .hero-stats, .meter").forEach((el) => io.observe(el));

  // rage meter fill
  const meter = $(".meter");
  const mio = new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting) return;
    const fill = $("[data-meter-fill]");
    const label = $("[data-meter-label]");
    fill.style.width = "87%";
    const stages = ["Calibrating…", "Mildly annoyed", "Typing…", "Deleted a reply and retyped it", "Quote-tweeting with 'imagine'", "PEAK RAGE — 87%"];
    stages.forEach((s, i) => setTimeout(() => (label.textContent = s), i * 420));
    mio.disconnect();
  }, { threshold: 0.4 });
  mio.observe(meter);
}

/* ---------- bait generator ---------- */
function generator() {
  const body = $("[data-bait]");
  const btn = $("[data-gen]");
  const copyBtn = $("[data-copy-bait]");
  const tweetIt = $("[data-tweet-it]");
  const replies = $("[data-fake-replies]");
  const rts = $("[data-fake-rts]");
  const likes = $("[data-fake-likes]");
  let current = "";
  let last = -1;

  const setLink = () => {
    const text = `${current}\n\n$RAGEBAIT @${CONFIG.xHandle}`;
    tweetIt.href = `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
  };

  const gen = () => {
    let i;
    do { i = Math.floor(Math.random() * BAIT.length); } while (i === last && BAIT.length > 1);
    last = i;
    current = BAIT[i];
    body.classList.add("swap");
    setTimeout(() => {
      body.textContent = current;
      body.classList.remove("swap");
      // replies always dwarf likes. that's the point.
      const r = 800 + Math.floor(Math.random() * 12000);
      replies.textContent = fmt(r);
      rts.textContent = fmt(Math.floor(r * (0.15 + Math.random() * 0.3)));
      likes.textContent = fmt(Math.floor(r * (0.05 + Math.random() * 0.2)));
      setLink();
    }, 180);
  };

  btn.addEventListener("click", gen);
  copyBtn.addEventListener("click", () => {
    if (!current) return toast("Generate something first.");
    copy(current, "Bait copied. Go be wrong.");
  });
  tweetIt.addEventListener("click", (e) => {
    if (!current) { e.preventDefault(); toast("Generate something first."); }
  });
}

/* ---------- konami-lite: click the chimp 5x ---------- */
function easterEgg() {
  const chimp = $(".chimp");
  let n = 0;
  chimp.addEventListener("click", () => {
    n++;
    if (n === 5) {
      toast("He's still thinking. Leave him alone.");
      chimp.style.transition = "transform 1s";
      chimp.style.transform = "rotate(360deg) scale(1.04)";
      setTimeout(() => (chimp.style.transform = ""), 1100);
      n = 0;
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  applyConfig();
  nav();
  ticker();
  thoughts();
  observe();
  generator();
  easterEgg();
});
