# $RAGEBAIT

Landing page for **$RAGEBAIT**, the memecoin whose only utility is a Twitter/X account that posts the worst takes imaginable until you reply.

Static site. No build step. Open `index.html` or serve the folder.

## Customise

Everything you'll want to change lives at the top of `script.js`:

```js
const CONFIG = {
  xHandle: "ragebaitpf",                 // X handle without the @
  contractAddress: "7gMD...pump",        // shown in the CA box; empty shows "COMING SOON"
  buyUrl: "https://pump.fun/coin/...",   // dex / launchpad link; empty falls back to X
};
```

- `BAIT` in `script.js` is the list the Bait Generator pulls from.
- `TICKER` is the red scrolling banner under the hero.
- `THOUGHTS` is what the chimp is thinking in the speech bubble.
- Swap `assets/chimp.png` to change the art.

## Deploy

Push to GitHub and enable **Settings → Pages → Deploy from branch** on the root of your branch. Nothing else needed.
