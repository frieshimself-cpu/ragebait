# $CVIRUS

Landing page for **$CVIRUS**, the memecoin that spreads like a virus. The dev wallet (patient zero) buys $1 of other pump.fun coins, calls them out, and every call-out promotes $CVIRUS.

Front end only. Static HTML/CSS/JS with no build step and no dependencies. Open `index.html` or serve the folder.

## Configure

Everything lives in `js/config.js`:

```js
window.CVIRUS_CONFIG = {
  contractAddress: "",  // token mint. Empty shows "INCUBATING". Set it to enable live price from DexScreener
  devWallet: "",        // patient zero, linked to Solscan
  buyUrl: "",           // defaults to https://pump.fun/coin/<CA> once the CA is set
  xUrl: "", xHandle: "", telegramUrl: "",
  supply: "1,000,000,000", launch: "pump.fun fair launch", tax: "0 / 0", dose: 1,
  infections: [],       // the real infection log (see below)
};
```

### Infection log

While `infections` is empty, the Outbreak Monitor runs a **simulation**, clearly labelled as demo data on the page. To show real call-outs, add an entry for each one:

```js
infections: [
  { ticker: "BONK", name: "Bonk", ca: "<mint>", usd: 1,
    tx: "https://solscan.io/tx/<sig>", post: "https://x.com/<handle>/status/<id>",
    time: "2026-12-11T14:00:00Z" },
],
```

The graph, terminal, counters and host table all build themselves from this list, and the badge switches to **LIVE FROM PATIENT ZERO**.

## What's on the page

- **Loader**: big sequencing counter with a split-curtain reveal
- **Hero**: real-time WebGL virus (Three.js, shader-warped surface, instanced spike proteins, bloom + chromatic film pass). Click it to pulse it; it bursts apart as you scroll. Falls back to a 2D canvas version if WebGL is unavailable.
- **Manifesto**: words light up as you scroll
- **How it spreads**: pinned scroll story on a mock coin card: scan → $1 buy → call-out → infected
- **Infect the board**: mini-game. Click coins to spend doses, infection spreads to neighbours, rugged coins block it. Times you and shares to X.
- **Outbreak monitor**: transmission graph, live terminal, stats, host table (from `infections`)
- **Genome / Biolab / Phases / FAQ**, giant footer wordmark
- Smooth scroll (Lenis), split-text reveals (GSAP), spore cursor trail, exposure meter, optional synthesized sound, easter egg (type `cvirus`)

All libraries are vendored in `vendor/`, so there's no CDN dependency. Because the hero uses an ES module, open the site through a web server (GitHub Pages, or `python3 -m http.server`) rather than double-clicking `index.html`; the 2D fallback still works from a file.

## Deploy

Push to GitHub and enable **Settings → Pages → Deploy from branch** on the repo root. The `CNAME` file points GitHub Pages at `ciruspf.net`; change it if you use a different domain. Works on Vercel/Netlify as a static site too.
