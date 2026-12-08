// Token Radar dashboard: renders window.RADAR (written by main.ts) as a board,
// a detail view per protocol, and a filter. No network: every byte ships here.
// Farm plans come from plan.js, the same code that writes board.json, so the
// page and the board can never disagree about a protocol's plan.

import { farmSteps } from './plan.js';

const D = window.RADAR;
const $ = (id) => document.getElementById(id);
const rows = D.rows;
const live = D.live;

/** Short money: 2753981495 -> "$2.75B", 51272081 -> "$51.3M". */
function money(n) {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return `$${n}`;
}

/** Full money with thousands separators for the detail view. */
function moneyFull(n) {
  return '$' + Math.round(n).toLocaleString('en-US');
}

/** A signed percent, or an em dash when unreported. */
function pct(v) {
  if (v === null || v === undefined) return '<span class="flat">—</span>';
  const cls = v > 0 ? 'up' : v < 0 ? 'down' : 'flat';
  return `<span class="${cls}">${v > 0 ? '+' : ''}${v.toFixed(1)}%</span>`;
}

/** Age in days as "423d", or an em dash when unknown. */
function ageText(a) {
  if (a === null || a === undefined) return '<span class="flat">—</span>';
  if (a >= 365) return `${(a / 365).toFixed(1)}y`;
  return `${a}d`;
}

/** Escape text for HTML. */
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** One board row as an object, from its compact array. */
function rowObj(r) {
  return {
    rank: r[0], slug: r[1], name: r[2], category: r[3], chains: r[4],
    tvl: r[5], chg: r[6], age: r[7], implied: r[8], gm: r[9], mm: r[10], wl: r[11],
  };
}

const state = { q: '', cat: '', chain: '', sort: 'rank', wlOnly: false, sel: null };
const bySlug = new Map(rows.map((r) => [r[1], r]));
const maxImplied = rows.length ? rows[0][8] : 1;

/** The rows after the current filter and sort. */
function visibleRows() {
  const q = state.q.trim().toLowerCase();
  let list = rows.filter((r) => {
    const o = rowObj(r);
    if (state.wlOnly && !o.wl) return false;
    if (state.cat && o.category !== state.cat) return false;
    if (state.chain && !o.chains.includes(state.chain)) return false;
    if (q && !(o.name.toLowerCase().includes(q) || o.slug.toLowerCase().includes(q))) return false;
    return true;
  });
  if (state.sort === 'tvl') list = [...list].sort((a, b) => b[5] - a[5]);
  else if (state.sort === 'growth') list = [...list].sort((a, b) => (b[6] ?? -1e9) - (a[6] ?? -1e9));
  else if (state.sort === 'age') list = [...list].sort((a, b) => (b[7] ?? -1) - (a[7] ?? -1));
  return list;
}

/** Render the board table for the current filter and sort. */
function renderBoard() {
  const list = visibleRows();
  const tb = document.querySelector('#board tbody');
  tb.innerHTML = list
    .map((r) => {
      const o = rowObj(r);
      const pctW = Math.max(2, Math.round((o.implied / maxImplied) * 100));
      return `<tr data-slug="${esc(o.slug)}" class="${state.sel === o.slug ? 'sel' : ''}">
        <td class="rank">${o.rank}</td>
        <td class="pname">${esc(o.name)}${o.wl ? '<span class="badge">watchlist</span>' : ''}</td>
        <td>${esc(o.category || '—')}</td>
        <td>${esc(o.chains.slice(0, 2).join(', ') || '—')}</td>
        <td class="num">${money(o.tvl)}</td>
        <td class="num">${pct(o.chg)}</td>
        <td class="num">${ageText(o.age)}</td>
        <td class="num">${money(o.implied)}<div class="bar"><i style="width:${pctW}%"></i></div></td>
      </tr>`;
    })
    .join('');
  $('count').textContent =
    list.length === rows.length
      ? `${rows.length} protocols ranked · ${D.watchlist_size} on the watchlist · ${D.early_size} early finds below the floor`
      : `${list.length} of ${rows.length} protocols match the filter`;
  tb.querySelectorAll('tr').forEach((tr) => tr.addEventListener('click', () => showDetail(tr.dataset.slug)));
}

/** Render the "Already launched" table, by market cap. */
function renderLive() {
  $('live').querySelector('tbody').innerHTML = live
    .map(
      (l) => `<tr>
        <td class="pname">${esc(l[1])}</td>
        <td>${esc(l[2] || '—')}</td>
        <td class="num">${money(l[3])}</td>
        <td class="num">${l[4] === null ? '—' : money(l[4])}</td>
        <td class="num">${pct(l[5])}</td>
      </tr>`,
    )
    .join('');
}

/** Render one protocol's detail view: the record, the model breakdown, the farm plan. */
function showDetail(slug) {
  const r = bySlug.get(slug);
  if (!r) return;
  const o = rowObj(r);
  state.sel = slug;
  const base = Math.round(o.tvl * D.model.base_multiple);
  const steps = farmSteps(
    { name: o.name, category: o.category, chains: o.chains, tvl_usd: o.tvl },
    o.age,
  );
  $('detail').hidden = false;
  $('detail').innerHTML = `
    <h2>${esc(o.name)} <span class="ver">rank #${o.rank}</span></h2>
    <p class="sub">${esc(o.slug)} · ${esc(o.category || 'no category')} · ${esc(o.chains.join(', ') || 'no chain listed')} ·
    ${o.wl ? 'on the watchlist' : 'an early find below the watchlist floor'} · records no token.</p>
    <div class="kv">
      <div><b>Implied value</b><span>${moneyFull(o.implied)}</span><small>TVL $${moneyFull(o.tvl).slice(1)} × 0.30 × ${o.gm.toFixed(2)} × ${o.mm.toFixed(2)}</small></div>
      <div><b>TVL</b><span>${money(o.tvl)}</span><small>at the snapshot's date</small></div>
      <div><b>7-day growth</b><span>${o.chg === null ? '—' : `${o.chg > 0 ? '+' : ''}${o.chg.toFixed(1)}%`}</span><small>growth multiplier ${o.gm.toFixed(2)}</small></div>
      <div><b>Age with no token</b><span>${o.age === null ? 'unknown' : `${o.age} days`}</span><small>maturity multiplier ${o.mm.toFixed(2)}</small></div>
    </div>
    <h2>Farm plan</h2>
    <p class="hint">Six steps, built from this protocol's own record. It positions a reader for a launch that may never come; it never promises one.</p>
    <ol class="steps">${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`;
  $('detail').scrollIntoView({ block: 'start' });
  renderBoard();
}

/** Fill the snapshot line, the model card's worked example, and the filter options. */
function initMeta() {
  $('meta').textContent =
    `Snapshot ${D.as_of} · source: DefiLlama · watchlist floor $${(D.floor_usd / 1e6).toFixed(0)}M TVL · ` +
    `${D.board_size} ranked of ${D.total_protocols} protocols in the snapshot`;
  $('model-ver').textContent = `model ${D.model_version}`;
  const top = rowObj(rows[0]);
  const base = Math.round(top.tvl * D.model.base_multiple);
  $('model-example').textContent =
    `Worked example — rank #1 ${top.name}: $${moneyFull(top.tvl).slice(1)} TVL × 0.30 = $${moneyFull(base).slice(1)} base, ` +
    `× ${top.gm.toFixed(2)} growth, × ${top.mm.toFixed(2)} age = ${moneyFull(top.implied)} implied value.`;
  const cats = [...new Set(rows.map((r) => r[3]).filter(Boolean))].sort();
  cats.forEach((c) => {
    const op = document.createElement('option');
    op.value = c;
    op.textContent = c;
    $('cat').appendChild(op);
  });
  const chains = [...new Set(rows.flatMap((r) => r[4]))].sort();
  chains.forEach((c) => {
    const op = document.createElement('option');
    op.value = c;
    op.textContent = c;
    $('chain').appendChild(op);
  });
}

/** Wire the controls, honour the URL (?slug=, ?cat=, ?chain=, ?q=, ?sort=), render. */
function init() {
  initMeta();
  $('q').addEventListener('input', (e) => {
    state.q = e.target.value;
    renderBoard();
  });
  $('cat').addEventListener('change', (e) => {
    state.cat = e.target.value;
    renderBoard();
  });
  $('chain').addEventListener('change', (e) => {
    state.chain = e.target.value;
    renderBoard();
  });
  $('sort').addEventListener('change', (e) => {
    state.sort = e.target.value;
    renderBoard();
  });
  $('wl-only').addEventListener('change', (e) => {
    state.wlOnly = e.target.checked;
    renderBoard();
  });
  const params = new URLSearchParams(location.search);
  if (params.get('q')) {
    state.q = params.get('q');
    $('q').value = state.q;
  }
  if (params.get('cat')) {
    state.cat = params.get('cat');
    $('cat').value = state.cat;
  }
  if (params.get('chain')) {
    state.chain = params.get('chain');
    $('chain').value = state.chain;
  }
  if (params.get('sort')) {
    state.sort = params.get('sort');
    $('sort').value = state.sort;
  }
  if (params.get('wl') === '1') {
    state.wlOnly = true;
    $('wl-only').checked = true;
  }
  renderBoard();
  renderLive();
  const slug = params.get('slug');
  if (slug && bySlug.has(slug)) showDetail(slug);
}

init();
