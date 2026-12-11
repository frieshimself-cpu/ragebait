/* ==========================================================================
   $CVIRUS CONFIG
   Everything you need to edit lives in this file. No build step.
   ========================================================================== */
window.CVIRUS_CONFIG = {
  ticker: "CVIRUS",

  // Token mint address. Leave "" and the site shows "INCUBATING".
  // When set, the site pulls live price / market cap from DexScreener.
  contractAddress: "DHmTvnAbvMV4xgoeaLCzxsEmGeN6Fab8qE36jsttpump",

  // The dev wallet (patient zero). Shown on the site + linked to Solscan.
  devWallet: "F2LNcozXYtZ5vas3SzQqwof5W33d3g8rTWV8yB5HhqGg",

  // Links. Empty links are hidden / fall back gracefully.
  buyUrl: "",        // e.g. "https://pump.fun/coin/<CA>"
  xUrl: "",          // e.g. "https://x.com/cvirus"
  xHandle: "",       // e.g. "cvirus" (without @), used in the call-out generator
  telegramUrl: "",   // e.g. "https://t.me/cvirus"

  // Pathogen profile (tokenomics panel)
  supply: "1,000,000,000",
  launch: "pump.fun fair launch",
  tax: "0 / 0",
  dose: 1, // USD the dev wallet spends per infected coin

  /* ------------------------------------------------------------------------
     INFECTION LOG
     Every real $1 buy + call-out the dev wallet makes goes here.
     When this list is empty the log runs in clearly-labelled SIMULATION mode.
     Newest first. Only "ticker" is required, everything else is optional.

     {
       name:   "Some Coin",
       ticker: "SOME",
       ca:     "So1ana...pump",
       usd:    1,
       tx:     "https://solscan.io/tx/<signature>",
       post:   "https://x.com/<handle>/status/<id>",
       time:   "2026-12-11T14:00:00Z"
     },
     ------------------------------------------------------------------------ */
  infections: [],
};
