// Shared farm-plan generator for the token radar.
//
// One source of truth, used twice: lib/model.ts (Node) calls farmSteps() to write
// board.json's farm_steps, and dashboard/app.js (browser) calls the same function
// to render the plan in the detail view. The screenshots and the code therefore
// always agree: the plan a reader sees is the plan the board carries.
//
// Every step is one string, "action. Cost: .... Time: ....", built only from the
// protocol's own snapshot record (category, chains, TVL, age). No protocol name
// is ever special-cased, and no step promises an airdrop: a protocol "records no
// token", and the plan positions a reader for a launch that may never come.

/** Rough gas for one simple transaction on a chain, in USD. Stated estimates. */
const GAS_USD = {
  Ethereum: 8,
  Base: 0.5,
  Arbitrum: 0.5,
  Optimism: 0.5,
  Solana: 0.05,
  'BNB Chain': 0.3,
  Polygon: 0.1,
  Avalanche: 0.5,
  Sui: 0.1,
  Aptos: 0.1,
  Bitcoin: 3,
  Bittensor: 0.5,
  Ripple: 0.05,
  Flare: 0.5,
  Monad: 0.1,
  CORE: 0.5,
  'Babylon Genesis': 0.5,
};

/** Gas for a chain, falling back to $1 when the chain is not listed. */
export function gasUsd(chain) {
  const g = GAS_USD[chain];
  return typeof g === 'number' ? g : 1;
}

/** A dollar figure, "$0.05" under a dollar, "$8" above it. */
export function usd(n) {
  return n < 1 ? `$${n.toFixed(2)}` : `$${Math.round(n)}`;
}

/** The first chain a protocol names, or a neutral phrase. */
export function chainOf(p) {
  return p.chains && p.chains.length > 0 ? p.chains[0] : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
export function capitalFor(p) {
  if (p.tvl_usd >= 1_000_000_000) return 250;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer window. */
export function holdDaysFor(age) {
  if (age === null || age === undefined) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/**
 * The category's two actions: the core position and a second, different
 * qualifying action. Matched on the category's words, never on a name.
 */
export function actionsFor(p, capital, chain) {
  const c = (p.category || '').toLowerCase();
  const name = p.name;
  const second = Math.min(25, Math.floor(capital / 2));
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return [
      `Supply $${capital} of USDC to ${name} on ${chain} as collateral and keep the loan-to-value below 50%.`,
      `Borrow $${second} of USDC against the supply once, repay it within a week, and leave the supply open.`,
    ];
  }
  if (c.includes('dex')) {
    return [
      `Provide $${capital} of liquidity to ${name}'s largest pool on ${chain} and keep the position open.`,
      `Swap $${second} through ${name}'s router on ${chain} so the wallet records trading volume.`,
    ];
  }
  if (c.includes('perpetual') || c.includes('derivative')) {
    return [
      `Deposit $${capital} of USDC as margin on ${name} and open one small hedged position.`,
      `Close the position after a day and open a second one the following week.`,
    ];
  }
  if (c.includes('bridge')) {
    return [
      `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`,
      `Bridge $${second} back a week later so the wallet shows two-way use.`,
    ];
  }
  if (c.includes('staking') || c.includes('restak')) {
    return [
      `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt token.`,
      `Restake the receipt once through the protocol's own restaking route.`,
    ];
  }
  if (c.includes('prediction')) {
    return [
      `Fund $${capital} and place one market position on ${name}.`,
      `Settle the position and place a second one in a different market.`,
    ];
  }
  if (c.includes('curator') || c.includes('allocator')) {
    return [
      `Deposit $${capital} into a ${name} vault on ${chain} and keep the vault shares.`,
      `Move $${second} between two of the vault's strategies so the wallet shows allocation activity.`,
    ];
  }
  if (c.includes('stable')) {
    return [
      `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`,
      `Hold the stable asset for a full week, then use it once in the protocol's own app.`,
    ];
  }
  if (c.includes('rwa')) {
    return [
      `Mint $${capital} of the protocol's yield-bearing asset on ${chain} and hold it.`,
      `Reinvest the first yield payout back into the same asset.`,
    ];
  }
  if (c.includes('insurance')) {
    return [
      `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active.`,
      `Renew the cover once before it lapses so the wallet shows continuous cover.`,
    ];
  }
  if (c.includes('yield') || c.includes('aggregator') || c.includes('farm')) {
    return [
      `Deposit $${capital} into ${name}'s highest-yield vault on ${chain} and keep the position open.`,
      `Claim the vault's yield once and compound it back into the same vault.`,
    ];
  }
  if (c.includes('chain')) {
    return [
      `Bridge $${capital} to the chain through ${name}'s native bridge and use the funds in an app on it.`,
      `Make one on-chain transaction a week from the same wallet.`,
    ];
  }
  if (c.includes('payment')) {
    return [
      `Pay $${capital} through ${name} on ${chain} to a merchant or card that accepts it.`,
      `Repeat a payment of at least $10 in a later week.`,
    ];
  }
  if (c.includes('governance') || c.includes('incentive')) {
    return [
      `Lock or delegate $${capital} of voting power through ${name} on ${chain}.`,
      `Vote once on a live proposal from the same wallet.`,
    ];
  }
  return [
    `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`,
    `Use the protocol's main feature a second time a week later, from the same wallet.`,
  ];
}

/**
 * A protocol's farm plan: six steps, each an action with what it costs and how
 * long it takes. Built only from the protocol's own record, so the same plan
 * reaches board.json and the dashboard's detail view.
 */
export function farmSteps(p, age) {
  const chain = chainOf(p);
  const gas = gasUsd(chain);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const [core, second] = actionsFor(p, capital, chain);
  const steps = [
    {
      text: 'Open a fresh wallet that holds only the funds you plan to farm, and write its seed phrase on paper, never in a file or a chat.',
      cost: `about ${usd(gas)} of gas for the first transaction`,
      time: '5 minutes',
    },
    { text: core, cost: `$${capital} of capital and about ${usd(gas)} of gas`, time: '15 minutes to set up' },
    { text: second, cost: `about ${usd(Math.max(gas, 1))} of gas and the small position`, time: '10 minutes' },
    {
      text: 'Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.',
      cost: `about ${usd(gas)} of gas a week`,
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: 'Before you withdraw, open the protocol\u2019s own points or rewards page and claim only from the link it publishes, never pay anyone to claim for you, and write the wallet, the dates and every transaction in a farm log.',
      cost: 'no fee to check',
      time: '10 minutes',
    },
  ];
  return steps.map((s) => {
    let out = `${s.text} Cost: ${s.cost}. Time: ${s.time}.`;
    if (out.length > 600) out = `${out.slice(0, 596)}...`;
    return out;
  });
}
