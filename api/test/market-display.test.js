import assert from 'node:assert/strict';
import test from 'node:test';

import getMarketRows from '../../www/src/functions/get-market-rows.js';
import getWeeklyMovers from '../../www/src/functions/get-weekly-movers.js';

const monday = Date.parse('2026-12-28T00:00:00-06:00');
const day = 86400000;
const nextMonday = monday + day * 7;
const candle = (open, close, time = monday, games = 0) => ({
  startedAt: new Date(time).toISOString(),
  open,
  close,
  games
});
const listing = (name, history, holdingValue = 0, isActive = true) => ({
  player: { name, isActive, sharePrice: history.at(-1)?.close ?? 100 },
  shares: holdingValue ? 2 : 0,
  holdingValue,
  history
});
const rows = [
  listing('Casey', [candle(200, 215, monday - 1)]),
  listing('Drew', [candle(60, 45)], 89),
  listing('Alex', [candle(110, 130)], 255),
  listing('Eli', []),
  listing('Blake', [candle(20, 30)], 59, false)
];
const sorted = (field, descending, extra) =>
  getMarketRows(rows, {
    start: monday,
    end: monday + day,
    term: '',
    field,
    descending,
    ...extra
  }).map(row => row.player.name);

test('all four market headers reverse and numeric ties use alphabetical order', () => {
  assert.deepEqual(sorted('name', false), ['Alex', 'Casey', 'Drew', 'Eli']);
  assert.deepEqual(sorted('name', true), ['Eli', 'Drew', 'Casey', 'Alex']);
  assert.deepEqual(sorted('price', true), ['Casey', 'Alex', 'Eli', 'Drew']);
  assert.deepEqual(sorted('price', false), ['Drew', 'Eli', 'Alex', 'Casey']);
  assert.deepEqual(sorted('change', true), ['Alex', 'Casey', 'Eli', 'Drew']);
  assert.deepEqual(sorted('change', false), ['Drew', 'Casey', 'Eli', 'Alex']);
  assert.deepEqual(sorted('value', true), ['Alex', 'Drew', 'Casey', 'Eli']);
  assert.deepEqual(sorted('value', false), ['Casey', 'Eli', 'Drew', 'Alex']);
  assert.equal(rows[0].player.name, 'Casey');
});

test('sorting respects search, inactive visibility and access to inactive holdings', () => {
  assert.deepEqual(sorted('change', true, { showInactive: true }), [
    'Blake',
    'Alex',
    'Casey',
    'Eli',
    'Drew'
  ]);
  assert.deepEqual(sorted('price', false, { owned: true }), [
    'Blake',
    'Drew',
    'Alex'
  ]);
  assert.deepEqual(sorted('price', false, { term: '  ALeX ' }), ['Alex']);
});

test('week change uses the first open and last close and resets at Chicago midnight on Monday', () => {
  const data = [
    listing('Alex', [
      candle(150, 100, monday - 1),
      { ...candle(100, 110, monday, 2), change: -5 },
      candle(110, 113, monday + 3 * day, 1)
    ])
  ];
  const change = start =>
    getMarketRows(data, {
      term: '',
      field: 'change',
      start,
      end: start + 7 * day
    })[0].weekChange;
  assert.equal(change(monday), 0.13);
  assert.equal(change(nextMonday), 0);
  assert.equal(change(monday - 7 * day), -1 / 3);
});

test('weekly banner stays hidden during holidays even with fresh trades', () => {
  const prices = [
    listing('Alex', [candle(20, 60, monday - 1, 1), candle(60, 65, monday)]),
    listing('Blake', [candle(60, 20, nextMonday, 1)]),
    listing('Casey', [])
  ];
  assert.deepEqual(getWeeklyMovers(prices, monday, nextMonday), []);
  assert.deepEqual(
    getWeeklyMovers(
      [listing('Drew', [candle(1, 1, monday, 1)])],
      monday,
      nextMonday
    ),
    []
  );
});

test('the weekly game check covers the club even if the participants went inactive', () => {
  const players = [
    listing('Alex', [candle(100, 120, monday, 1)], 0, false),
    listing('Blake', [candle(100, 102)])
  ];
  const movers = getWeeklyMovers(players, monday, nextMonday);
  assert.deepEqual(
    movers.map(m => m.listing.player.name),
    ['Blake']
  );
});

test('weekly movers rank the five largest net percentages in either direction', () => {
  const listings = [
    listing('Alex', [
      candle(200, 40, monday - 1, 3),
      candle(40, 80, monday, 1),
      candle(80, 60, nextMonday - 1)
    ]),
    listing('Blake', [candle(100, 40)]),
    listing('Casey', [candle(100, 250)], 0, false),
    listing('Drew', [candle(300, 360)]),
    listing('Eli', [candle(100, 130)]),
    listing('Fran', [candle(100, 110)]),
    listing('Gail', [candle(100, 105)])
  ];
  const movers = getWeeklyMovers(listings, monday, nextMonday);
  assert.deepEqual(
    movers.map(m => m.listing.player.name),
    ['Blake', 'Alex', 'Eli', 'Drew', 'Fran']
  );
  assert.equal(movers[0].rate, -0.6);
  assert.equal(movers[1].rate, 0.5);
  assert.equal(movers[1].open, 40);
  assert.equal(movers[1].close, 60);
  assert.equal(
    getWeeklyMovers(listings, monday, nextMonday, true)[0].listing.player.name,
    'Casey'
  );
});
