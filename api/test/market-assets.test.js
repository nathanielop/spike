import assert from 'node:assert/strict';
import test from 'node:test';

import funds from '#src/constants/funds.js';
import getFundAllocations from '#src/functions/get-fund-allocations.js';
import getFundBaskets from '#src/functions/get-fund-baskets.js';
import getFundPrices from '#src/functions/get-fund-prices.js';
import getMarketIndices from '#src/functions/get-market-indices.js';
import getOptionModel from '#src/functions/get-option-model.js';
import getPlayerTicker from '#src/functions/get-player-ticker.js';
import getMarketRows from '../../www/src/functions/get-market-rows.js';
import getWeeklyMovers from '../../www/src/functions/get-weekly-movers.js';

test('tickers are readable, unique and avoid reserved symbols', () => {
  const used = new Set();
  const ticker = name => {
    const result = getPlayerTicker(name, used);
    used.add(result);
    return result;
  };
  assert.equal(ticker('Alex Green'), 'AGRE');
  assert.equal(ticker('Al Gréén'), 'AGRE2');
  assert.equal(ticker('Frank Orman'), 'FORM2');
  assert.equal(ticker('Club'), 'CLUB2');
  assert.equal(ticker('田中'), 'PLR');
  assert.equal(ticker('田村'), 'PLR2');
  assert.equal(used.size, 6);
});

test('unified search matches issuers, player tickers and leveraged funds without exposing inactive players', () => {
  const listings = [
    {
      player: { name: 'Alex Green', isActive: true },
      ticker: 'AGRE',
      history: []
    },
    {
      player: { name: 'Amber Grey', isActive: false },
      ticker: 'AGRE2',
      history: []
    },
    ...Object.entries(funds).map(([symbol, fund]) => ({
      symbol,
      ...fund,
      history: []
    }))
  ];
  const find = (term, options) =>
    getMarketRows(listings, { term, field: 'name', ...options }).map(
      row => row.symbol ?? row.ticker
    );
  assert.deepEqual(find('  $AgRe '), ['AGRE']);
  assert.deepEqual(find('Agre', { showInactive: true }), ['AGRE', 'AGRE2']);
  assert.deepEqual(find('total vonguard'), ['TOTAL', 'TOTX']);
  assert.deepEqual(find('uShares 2x'), ['FRMX']);
  assert.deepEqual(find('departments'), ['SUCCESS', 'SUPPORT', 'ENG', 'SALES']);
  assert.deepEqual(find('leveraged'), ['FRMX', 'TOTX']);
  assert.deepEqual(find('hot hand'), ['FORM', 'FRMX']);
});

test('all indices carry quiet player prices, apply rankings and can move alongside ETFs and players', () => {
  const now = new Date('2026-12-30T15:00:00Z');
  const yesterday = new Date(now - 86400000);
  const quote = (open, close, startedAt = now, games = 1) => ({
    open,
    close,
    startedAt,
    games
  });
  const indices = getMarketIndices(
    [200, 160, 120, 80]
      .map((sharePrice, i) => ({
        id: String(i),
        sharePrice,
        isActive: true,
        history: [
          i === 0 ? quote(150, 200) : quote(sharePrice, sharePrice, yesterday)
        ]
      }))
      .concat({
        id: 'out',
        sharePrice: 1,
        isActive: false,
        history: [quote(100, 1)]
      })
  );
  assert.deepEqual(
    indices.map(row => row.level),
    [140, 200, 80]
  );
  assert.deepEqual(
    indices.map(row => row.history.at(-1).open),
    [127.5, 160, 80]
  );
  const assets = [
    ...indices,
    { name: 'Hot Hand', symbol: 'FORM', history: [quote(100, 117)] },
    { player: { name: 'Gray', isActive: true }, history: [quote(100, 97)] }
  ];
  assert.deepEqual(
    getWeeklyMovers(assets, +now - 1, +now + 1, false).map(
      ({ listing }) => listing.symbol ?? listing.player.name
    ),
    ['LEAD', 'FORM', 'CLUB', 'Gray']
  );
  assert.deepEqual(getWeeklyMovers(assets, +now + 1, +now + 2, false), []);
  assert.ok(
    getMarketIndices([]).every(row => !row.history.length && row.level === null)
  );
});

test('sector and statistical baskets select distinct rosters and reset leveraged exposure using only prior games', () => {
  const roster = ['a', 'b', 'c', 'd', 'e'].map((id, i) => ({
    id,
    isActive: i !== 4,
    department: i < 2 ? 'Engineering' : null
  }));
  const games = roster.map(({ id }, i) => ({
    playerId: id,
    margin: [11, 2, -3, 4, 3][i],
    expectedMargin: [10, -3, 0, 5, 1][i]
  }));
  const targets = getFundBaskets(games, roster);
  assert.equal(targets.EDGE[0].playerId, 'b');
  assert.equal(targets.EDGE[0].weight, 0.4);
  assert.equal(targets.CLUTCH[0].weight, 0.35);
  assert.equal(targets.FORM.length, 4);
  assert.deepEqual(
    targets.ENG.map(row => row.weight),
    [0.5, 0.5]
  );
  assert.equal(targets.TOTAL.length, 4);
  const gamePrices = new Map(roster.map(p => [p.id, 100]));
  const levels = new Map();
  const allocations = getFundAllocations(targets, levels, gamePrices);
  for (const [base, leveraged] of [
    ['TOTAL', 'TOTX'],
    ['FORM', 'FRMX']
  ]) {
    assert.deepEqual(
      allocations[leveraged].map(row => row.microsPerShare),
      allocations[base].map(row => row.microsPerShare * 2)
    );
  }
  const quotes = getFundPrices(allocations, levels, [
    { playerId: 'a', price: 80, previousPrice: 100 }
  ]);
  assert.equal(quotes.find(row => row.symbol === 'TOTAL').price, 95);
  assert.equal(quotes.find(row => row.symbol === 'TOTX').price, 90);
  gamePrices.set('a', 80);
  const after = getFundAllocations(targets, levels, gamePrices);
  assert.ok(
    Math.abs(
      after.TOTX[0].microsPerShare / after.TOTAL[0].microsPerShare -
        (2 * 90) / 95
    ) < 0.00001
  );
  for (const [symbol, basket] of Object.entries(after)) {
    const leverage = funds[symbol].leverage ?? 1;
    const capital = basket.reduce(
      (sum, row) => sum + row.microsPerShare * gamePrices.get(row.playerId),
      0
    );
    if (basket.length) {
      assert.ok(
        Math.abs(capital - (levels.get(symbol) ?? 100e6) * leverage) < 500
      );
    }
  }
  const model = getOptionModel(100, [], 2);
  assert.equal(
    model.quote({ kind: 'call', strike: 100, games: 3 }).maxPayout,
    156
  );
});
