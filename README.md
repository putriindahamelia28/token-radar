# token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/putriindahamelia28/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/putriindahamelia28/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Build the best token launch radar. It reads a sealed snapshot of every protocol DefiLlama tracks, works out which ones still record no token and are not a wrapped or staked product of one that trades, and ranks them by what their launch would be worth; then it hands in a web dashboard that shows the board, a detail view for each protocol and the steps to farm it.

## The model (radar-2)

```
implied value = TVL × 0.30 × (1 + growth × 0.6) × (0.70 + age factor)
```

- **Base.** A launch is priced at 30% of the protocol's TVL at the snapshot's date.
- **Growth.** The 7-day TVL change, clamped to −50%…+100%, moves the multiple by 0.6× the change.
- **Age.** How long the protocol has run with no token: 0.70 for a newborn, up to 1.20 after four years. Unknown age counts as one year.
- **No names are special.** The same function scores every row. The board applies the house's watchlist rule to every candidate, floor or not: no exchange, no bridge, no liquid staking or restaking, no versioned pool, no wrapped or staked product, no exchange-prefixed name — so the board ranks protocols, not wrappers of someone else's token.

The board covers all 40 watchlist protocols plus 161 early finds below the $50M floor (201 rows), and keeps the 24 largest already-launched protocols apart, shown by market cap, so a launch candidate is never mixed with a launch that already happened.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
```

Requires Node.js 22.18 or later, standard library only. `main.ts` reads the snapshot, writes `out/board.json`, `out/dashboard/data.js`, copies `dashboard/` and `screenshots/` to `out/`, and writes `out/dossier.json`. The run is deterministic: two runs write the same bytes.

## Layout

- `main.ts` — the entrypoint: snapshot in, board + dashboard + dossier out.
- `lib/model.ts` — the radar-2 model, the board builder, the snapshot parser.
- `dashboard/` — the static page (no network): `index.html`, `app.css`, `app.js`, `plan.js` (the farm-plan generator shared with the model), `data.js` (generated).
- `screenshots/` — the board, a protocol's detail view, a filtered view.
- `vendor/makefun-board.ts` — make.fun's dossier library, copied from the kit.

---

<sub>Entered on [make.fun](https://make.fun/?ref=th2a97eh&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
