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

- Boot sequence, 3D virus renderer (canvas), spore particle field, glitch/scanline/noise FX, custom cursor
- Transmission Protocol: animated 4-stage infection cycle
- Outbreak Monitor: transmission graph, live terminal, stats with sparklines, host table
- Genome Sequence: tokenomics with an animated DNA helix
- Biolab: a call-out generator (pick a host ticker + strain, then copy it or post it to X)
- Outbreak Phases roadmap, FAQ, footer disclaimer

## Deploy

Push to GitHub and enable **Settings → Pages → Deploy from branch** on the repo root. Works on Vercel/Netlify as a static site too.
