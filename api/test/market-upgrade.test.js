import assert from 'node:assert/strict';

import getOptionModel from '#src/functions/get-option-model.js';
import matchFixture from '#test-support/match-fixture.js';

matchFixture('market upgrade', async ({ check, ids, createId }) => {
  const { default: migration } = await import(
    '#src/migrations/2026-12-31-06.js'
  );
  await check(
    'settles net holdings and open contracts at the previous market before rebuilding history',
    async ({ tx, run, balance }) => {
      await tx.raw(`
        set local search_path to pg_temp, public;
        alter table pg_temp."sharePrices" drop column "tradeId", drop column "priceBeforeRepricing", alter column "gameId" set not null;
        alter table pg_temp."shareTrades" drop column total, drop column "isRepricingSale";
        alter table pg_temp."optionPositions" drop column "isRepricingSale";
        alter table pg_temp.players drop column "sharesOutstanding", drop column "houseShares"
      `);
      const playerId = ids[0];
      const ownerId = ids[4];
      await tx('players')
        .where({ id: playerId })
        .update({ sharePrice: 115, elo: 351 });
      const [old] = await tx('sharePrices')
        .insert({
          playerId,
          gameId: createId(),
          previousPrice: 100,
          price: 115,
          margin: 11,
          expectedMargin: 0
        })
        .returning('id');
      await tx('shareTrades').insert([
        { playerId, ownerId, shares: 4, price: 100 },
        { playerId, ownerId, shares: -1, price: 115 },
        { playerId, ownerId: playerId, shares: 1, price: 100 },
        { playerId, ownerId: ids[5], shares: 2, price: 100 }
      ]);
      const call = {
        playerId,
        ownerId,
        kind: 'call',
        strike: 100,
        shortStrike: null,
        quantity: 2,
        games: 3,
        remaining: 2,
        ask: 6,
        maxPayout: 78,
        entryPrice: 100,
        entryIv: 0.08
      };
      const spread = {
        ...call,
        kind: 'callSpread',
        shortStrike: 110,
        maxPayout: 10
      };
      const worthless = {
        ...call,
        kind: 'put',
        strike: 50,
        maxPayout: 49,
        ask: 1
      };
      await tx('optionPositions').insert([
        call,
        spread,
        worthless,
        {
          ...call,
          status: 'sold',
          payout: 21,
          closedAt: new Date(),
          closePrice: 110
        },
        { ...call, ownerId: playerId }
      ]);
      const model = getOptionModel(115, [15]);
      const bids = [call, spread, worthless].map(
        position => model.quote({ ...position, games: 2 }, false).bid * 2
      );
      assert.equal(bids[2], 0);
      await migration.up(tx);
      assert.equal(await balance(4), 30000 + 3 * 115 + bids[0] + bids[1]);
      assert.equal(await balance(5), 30000 + 2 * 115);
      assert.equal(await balance(0), 30000 + 115 + bids[0]);
      const player = await tx('players').where({ id: playerId }).first();
      assert.equal(player.elo, 351);
      assert.equal(player.sharePrice, 117);
      assert.equal(player.sharesOutstanding, 0);
      const price = await tx('sharePrices').first();
      assert.equal(price.priceBeforeRepricing, 115);
      assert.equal(price.price, 117);
      assert.equal(price.isReconstructed, true);
      assert.notEqual(price.id, old.id);
      const positions = await tx('optionPositions').orderBy('id');
      assert.deepEqual(
        positions.map(p => p.payout),
        [...bids, 21, bids[0]]
      );
      assert.deepEqual(
        positions.map(p => p.isRepricingSale),
        [true, true, true, false, true]
      );
      assert.ok(positions.every(p => p.status === 'sold'));
      await assert.rejects(
        tx.transaction(trx =>
          trx('shareTrades').insert({
            playerId,
            ownerId: playerId,
            shares: 1,
            price: 117,
            total: 117
          })
        ),
        /no_self_share_trade/
      );
      await assert.rejects(
        tx.transaction(trx =>
          trx('optionPositions').insert({ ...call, ownerId: playerId })
        ),
        /no_self_option/
      );
      await tx.raw(
        'alter table pg_temp.players add column "houseShares" integer not null default 0'
      );
      const { market, optionMarket } = await run(4, {
        market: {
          activity: { shares: {}, total: {}, kind: {} },
          trades: { total: {}, isRepricingSale: {} },
          listings: { shares: {} }
        },
        optionMarket: {
          $: {},
          history: { bid: {}, payout: {}, isRepricingSale: {} }
        }
      });
      assert.deepEqual(
        market.activity
          .filter(t => !t.kind)
          .map(({ shares, total }) => ({ shares, total })),
        [
          { shares: 2, total: 200 },
          { shares: 1, total: 100 },
          { shares: -1, total: 115 },
          { shares: 4, total: 400 }
        ]
      );
      assert.equal(market.activity.filter(t => t.kind).length, 2);
      assert.ok(market.listings.every(p => p.shares === 0));
      assert.deepEqual(market.trades[0], { total: 345, isRepricingSale: true });
      assert.equal(
        optionMarket.history.filter(p => p.isRepricingSale).length,
        3
      );
      assert.equal(
        optionMarket.history.find(p => !p.isRepricingSale).bid,
        10.5
      );
    }
  );
  await check(
    'the house upgrade preserves earlier prices and holdings and enforces the new limits',
    async ({ tx, run }) => {
      const { default: upgrade } = await import(
        '#src/migrations/2026-12-31-16.js'
      );
      await tx.raw(`
        set local search_path to pg_temp, public;
        alter table pg_temp.players drop column "housePremium",
          add constraint bounded_house_shares check ("houseShares" between 0 and 10);
        alter table pg_temp."shareTrades" add constraint valid_house_trade
          check (not "isHouse" or abs(shares)=1)
      `);
      const playerId = ids[0];
      await tx('players')
        .where({ id: playerId })
        .update({ sharePrice: 103, houseShares: 2, sharesOutstanding: 3 });
      const trade = {
        playerId,
        isHouse: true,
        shares: 1,
        price: 103,
        total: 103
      };
      await tx('shareTrades').insert([
        { playerId, ownerId: ids[4], shares: 1, price: 101, total: 101 },
        { ...trade, price: 102, total: 102 },
        trade
      ]);
      const trades = await tx('shareTrades').orderBy('id');
      await upgrade.up(tx);
      assert.deepEqual(await tx('shareTrades').orderBy('id'), trades);
      const { market } = await run(4, {
        market: {
          listings: {
            player: { id: {}, sharePrice: {} },
            gamePrice: {},
            houseShares: {},
            housePremium: {},
            outstanding: {},
            holdingValue: {}
          }
        }
      });
      const listing = market.listings.find(row => row.player.id === playerId);
      assert.deepEqual(listing, {
        player: { id: playerId, sharePrice: 103 },
        gamePrice: 100,
        houseShares: 2,
        housePremium: 2,
        outstanding: 1,
        holdingValue: 103
      });
      await assert.rejects(
        tx.transaction(trx =>
          trx('players')
            .where({ id: playerId })
            .update({ houseShares: 101, sharesOutstanding: 102 })
        ),
        /bounded_house_shares/
      );
      for (const shares of [-101, 101]) {
        await assert.rejects(
          tx.transaction(trx =>
            trx('shareTrades').insert({
              ...trade,
              shares,
              total: Math.abs(shares) * (shares > 0 ? 103 : 104)
            })
          ),
          /valid_house_trade/
        );
      }
    }
  );
});
