# JTSpike

*Make sure you've included the provided privkey.pem and fullchain.pem in dev/src to avoid SSL Certificate errors!*

cd dev && bin/up

## Deploying the club update

1. Check the target database's `knex_migrations` table and take a backup. The migration runner applies all pending files. If `2026-07-02-00.js` is still pending, review it first. It irreversibly rescales existing balances, bounties and store prices.
2. Pause scoring and trading for the upgrade. Run the migrations from the new API version. Locally, with the target database configured, run `cd api && bin/migrate`. On Fly, once the running API image contains the new migrations, run `fly ssh console -a jtspike-api -C "sh -c 'cd /code && bin/migrate'"`. The Fly configuration does not run migrations automatically.
3. Verify the new API and migrations are both in place before switching the web app and resuming play. Keep `APP_URL` set to `https://www.jtspike.com` in production. New passkeys use `jtspike.com` and work on both the base domain and www. For older credentials, select **Use an older www.jtspike.com passkey** on www, then add a new key in Settings. Browsers supporting related origins can also use the older key on the base domain once the updated web server is deployed. Passwords still work.

The first five December 22 migrations add passkeys and challenges (`-00`), nine store items (`-01`), fixed odds and weekly boosts (`-02`), the quick game queue, lobbies and membership (`-03`), and 60 collectibles (`-04`). The collection includes 24 animated frames, 12 hats, 16 badges and eight courts. Migration `2026-12-22-05.js` updates the descriptions for Match Day and Round Trip. Existing items and purchases stay in place. The API's existing season worker adds a badge and two frames on each rollover. No separate cron service is required.

The December 31 migrations add per-session tablet locking (`-00`), point picks (`-01`), share trading and reconstructed prices (`-02`), four profile effects (`-03`), option positions (`-04`), quick game announcements (`-05`), market repricing and demand (`-06`), ten more effects (`-07`) and New Year reward eligibility (`-08`).

The ETF release adds fund history and departments (`-09`), a second claimable New Year reward (`-10`), house trading (`-11`), fund holdings and the daily rebalance job (`-12`), permanent player tickers (`-13`) and four-leg options (`-14`). These six migrations preserve player prices, balances, shares and open contracts. Before running the migration command above, check that the earlier repricing has already run with `select name from knex_migrations where name = '2026-12-31-06.js'`.

Migration `2026-12-31-15.js` starts the credit supply index at 100 and the TOTAL reserve at zero. It preserves existing prices, holdings, reward amounts and balances. Only rewards earned after this migration can fund reserve purchases. The existing daily fund worker handles both updates.

Migration `2026-12-31-16.js` separates the house share count from its contribution to the quote. It carries forward the original 1 cr premium for each existing house share, preserving all prices, positions and balances.

**The market upgrade is irreversible.** Migration `2026-12-31-06.js` sells existing holdings at the last pre-upgrade share price and closes open options and spreads at their pre-upgrade house bid, including zero bids. It credits the proceeds once, marks the sales in each owner's history, then rebuilds prices from the stored game margins and expectations in the same transaction. Existing closed positions, points, Elo, bets and gear are preserved. The upgrade records replaced prices in `sharePrices.priceBeforeRepricing`.

## Shared tablet

Sign in with the tablet’s match-admin account. In **Match room**, select **Lock tablet** and enter the same six-digit passcode twice. The room keeps the roster, lineup controls, live updates, score entry and match cancellation. The account header disappears. The API limits the locked session to match operations, including after a refresh, a direct profile link or navigation in another tab using that session.

From the scoreboard, go back to **Match room** and select **Unlock**. Five incorrect attempts trigger a one-minute wait. A successful unlock replaces the session key and opens the profile. Returning to the room locks it again unless you clear **Lock again when I return to the match room** during unlock. Other sign-ins remain independent. The lock covers this browser session. Device access and saved sign-in credentials are managed separately.

Each side of the scoreboard counts all completed series played together by that exact pair, across seasons. The middle shows Team 1 wins against Team 2 followed by Team 2 wins against Team 1. The club’s existing history cutoff of October 18, 2024 applies. Canceled and unfinished series do not count.

## Betting

The default slip covers the series winner. **Advanced** lets spectators choose combined scores over or under the line in any guaranteed game. A best-of-five offers games 1 through 3. One or more totals can stand alone or combine with a winner. **Simple** clears the totals. Participants can only back their own team to win.

Lines use up to 50 recent competitive games. The first sample with five results wins, in order of previous meetings, games with either pair, then club games. The opening line is 17.5 with even odds. Otherwise the line is the average rounded down plus 0.5 and the probability estimate adds two observations on each side. Parlay odds multiply the leg probabilities. The server checks the line and payout, applies the existing stake and profit limits and settles the locked quote at series end. Every leg must win. Canceling the match refunds the stake.

## Player market

**Profile → Market** trades in club credits. Each stock starts at 100 cr. The game price tracks a player's rating. Each game contributes one sixth of the signed Elo change, which accounts for the result and margin relative to pregame expectations. The price also moves 10% of the distance toward `(100 + (pregame Elo − 250) / 6) × credit supply index / 100`, with this correction capped at ±4 cr. The combined move rounds to a whole credit and stays between 1 and 26 cr in the direction of the result, subject to a 1 cr floor.

The quoted share price includes a demand premium. The first share held by a player or fund adds 1 cr, then every doubling adds another credit up to 12 cr at 2,048 shares. Buyers pay each successive price and sellers receive the same prices in reverse. Holdings show the proceeds of selling the full position now. Trading pauses for players in an active series. The server checks the quote, order total, balance and ownership before a trade commits.

The API's **House** trader targets a trade every couple of minutes across the entire market. It favors players it hasn't traded recently and skips live or inactive players. It estimates value using Elo, the credit supply index, recent margins against expectations, demand and a variable outlook. The wider the discount to that estimate, the more it buys. Purchases average about 10 shares and both orders and inventory are capped at 100 shares per player. A buy moves the quote by roughly 1 cr per 10 shares, rounded to the nearest credit with a minimum of 1 cr. The total house premium is capped at 10 cr or one tenth of the game price rounded up, whichever is lower. Sales unwind inventory in proportion to the premium they remove. It has no credit account. The database records inventory and the next randomized review time so restarts and extra API instances share one schedule.

Search by player, ETF, issuer or ticker. A `$` prefix narrows matches to tickers. Tap **Player**, **Price**, **Week %** or **Holding** to sort and tap again to reverse. Week % measures the change since Monday at midnight in Chicago, including games and trades. **Show inactive** reveals inactive listings. Existing positions remain accessible for closing. You can buy and sell your own shares. Direct options and spreads on yourself are blocked. You can trade a diversified fund that includes you.

The **Club**, **Leaders** and **Chasers** indices track average closing prices of active players with market history, the highest-priced quarter and the lowest-priced quarter. Select an index to inspect 5, 15 or 30 trading sessions. **Portfolio performance** appears with any open position. Net change equals current liquidation value plus sales and payouts minus opening liquidation value and purchases. Returns divide the change by opening value plus purchases over rolling 24-hour, 7-day and 30-day windows. Wallet rewards and deposits are excluded.

**This Week's Top Movers** shows the five largest percentage changes in either direction since Monday in Chicago. The ticker stays hidden until a game has been scored this week and at least one visible price has moved. It scrolls automatically when the quotes don't all fit, unless reduced motion is enabled. Pause to browse or select any quote to open its chart.

**Live trades** combines the ten most recent player and ETF share trades, option openings and early closes. Trades show the actual fill price and quantity. A short option opens as a sale and closes as a purchase. The feed shows the execution premium per contract. Automated player trades appear in the same format as other trades. The feed identifies TOTAL reserve purchases, keeps account names private and excludes automatic expirations and repricing sales.

The history migration replays eligible game scores chronologically from the club cutoff with simulated starting Elo of 250. Reconstructed candles are estimates because exact historic pregame ratings and past decay events were not stored. New games use live pregame ratings. Game candles show the quoted price immediately before and after each scored game. Day, week and month candles include both games and trades, grouped in America/Chicago time. Empty periods are omitted.

### Credit supply and TOTAL reserve

Select **Credit supply index** beneath the three market charts to see the 30-day change, growth in credits per active player, TOTAL shares held by the reserve and remaining cash. The index adjusts the Elo target used by game scoring and the automated trader. Existing prices, historical candles and option strikes stay in place. ETFs and indices pick up subsequent changes through their underlying players.

The opening balance per active player includes outstanding stakes and bounty deposits. It reverses share and option cash flows and subtracts both New Year promotions. The calculation uses a minimum base of 1,000 cr per player. From then on, each reward, purchase or settlement records its credit change in the same transaction as the balance update.

- Match participation, winner bonuses, daily rewards and season prizes increase supply. Store purchases decrease it. Settled casino rounds and match bets contribute only payouts less stakes.
- Promotional grants, trading activity, new account balances, bounty transfers, canceled bets and returned stakes do not generate supply. Changes in roster size alone do not increase the index.
- At 4 am Chicago time, the worker divides each day's net flow by the active player count. It divides the sum of those daily amounts over the last 30 days by the opening balance per player. The index takes 10% of positive growth, capped at 1% per 30 days, and compounds one thirtieth of that rate each day. An 8% growth reading maintained for 30 days moves the index from 100 to 100.8. Flat or negative growth holds the index steady.

The house separately matches 2% of match rewards, daily rewards and season prizes for the TOTAL reserve. Players receive their full payouts. After the daily rebalance, the reserve buys as many whole TOTAL shares as it can afford, including basket demand costs. The remainder carries forward in hundredths of a credit. Purchases appear as **Reserve** in Live trades, create fractional player holdings and participate in future rebalances. The reserve waits when TOTAL has fewer than two eligible members. Live matches defer the daily job in five-minute increments. Missed days settle chronologically with a single purchase at the current quote.

The policy settings live in `api/src/constants/credit-supply.js`. The database records signed flows in `creditFlows` and daily snapshots in `creditSupply`. Each snapshot links to its reserve trade when a purchase occurred.

### Funds

| Issuer | Tickers | Basket |
| --- | --- | --- |
| Vonguard | TOTAL, TOTX | Total Market holds active players at equal target weights. TOTX targets twice its daily return. |
| Vonguard | EDGE | Overachievers ranks average margin above expectation. |
| uShares | FORM, FRMX | Hot Hand ranks win rate. FRMX targets twice its daily return. |
| uShares | CLUTCH | Closers ranks wins by two or three points. |
| Spike Street | SALES, SUPPORT, SUCCESS, ENG | Equal weights within Sales, Customer Support, Customer Success and Engineering. |

Super admins assign `players.department` under **Settings → Player departments**. The allowed names live in `api/src/constants/departments.js`. New accounts are unassigned. A department needs two members to open trades. If membership falls below two, the next rebalance moves the fund into cash and holders can still sell.

Statistical funds rank the last ten results per player within the latest 100 club games. The top four receive 40%, 30%, 20% and 10%, splitting tied ranks equally. Historical baskets use results available before each session. Reconstruction creates chart data only. Real purchases issue fund shares and buy fractional player shares. Redemptions sell the corresponding fractions. Pooled fractions count toward demand rounded up to the next whole share per player. ETF fill totals include the cost or proceeds of crossing those demand steps.

The API registers `rebalanceFunds` in the existing work queue. It resets target weights at 4 am Chicago time, retrying in five minutes during a match. It only trades the difference between actual and target positions. Unissued funds have model allocations and no player orders. Standard funds target 100% exposure and 2× funds target 200% with daily financing. Fund prices track the underlying game moves, with a 1 cr floor and per-game limits of 26 cr and 52 cr respectively. Daily compounding and these limits can make leveraged returns differ from twice the longer-term benchmark return.

### Options

ETF options follow the same rules as player contracts. Each completed club game advances the ETF contract by one game. ETF trading pauses while any series is live.

Options use the game price for spot, volatility and settlement. Share orders cannot influence payouts. The house quotes long calls, long puts, debit call and put verticals, and both sides of iron condors and iron butterflies. Each contract covers one share. All legs open, close and settle together. The maximum loss is deducted from available credits at entry. A holder may close the position between matches. Otherwise it cash-settles after the underlying player’s next 3, 5 or 10 completed games. A call pays the positive difference between spot and strike. A put pays the reverse. A vertical caps that payout at the strike width. The final score, stock prices, expiries, betting payouts and player rewards commit together.

Iron condors have two inner strikes equally spaced around the selected center. An iron butterfly uses the same center strike for both inner legs. Both structures have equal wing widths. Buying pays the ask to buy the inner put and call and sell the outer wings. Selling reverses the legs and reserves the wing width less the bid received. A short position can be bought back at the house ask using the reserved collateral. Its closing proceeds equal the width less the buyback cost, floored at zero. Naked sales are disabled.

The order ticket plots net P&L at expiry for the selected quantity, including the entry premium. The dashed line marks the current game price and the hollow dots mark break-even prices. Drag, tap or use the arrow keys to inspect a price.

The house models per-game IV from the root mean square of the last 30 price moves blended with eight starting moves, divided by spot. It prices the payoff across a symmetric distribution of those moves with the 1 cr floor. The house marks up its ask and discounts its bid by `min(5%, 1.5% + 0.12 × IV)` using IV as a fraction. Asks round up and bids round down. This favors the house relative to model value and does not guarantee a profit on actual games.

The chain shows per-contract Greeks on model value. Delta and gamma use a one-credit change in spot, theta advances one game and vega increases per-game IV by one percentage point. The order and portfolio show net exposure across all legs and the selected quantity. Credits carry no interest rate in this model.

## Club rewards

Daily spins reset at Chicago midnight. The four common awards are 35, 65, 90 and 125 credits. Larger awards and probabilities are unchanged. The weekly activity check benches players after 60 days without a match. Weekly Elo decay keeps its existing schedule.

**Happy New Year** offers 10,000 credits once to each player account present when migration `2026-12-31-08.js` runs, including inactive accounts. The migration creates eligibility records with a shared seven-day deadline. Credits are added only when the player selects **Claim**. Dismissed rewards can be reopened on the profile home page through that deadline. The API enforces expiry and records each successful claim in `newYearRewards.claimedAt`.

The 100,000-credit **Market bonus** has a separate claim and seven-day window beginning when `2026-12-31-10.js` runs. The original receipt is preserved. Each eligible player can claim both rewards once.

The **Effects** slot includes Fire, Gravity Warp, Ripple and Stardust plus two new styles per rarity. Mint Fizz and Slipstream are common, Petal Dance and Pixel Pop are uncommon, Thunderclap and Ice Garden are rare, Northern Lights and Meteor Shower are epic, and Sunburst and Midnight Bloom are legendary. The two legendary effects have three copies each. Equip one effect alongside a frame in **Inventory**. Effects sit behind the portrait and frame.

## Gear rarity

Migration `2026-12-22-08.js` assigns existing gear a permanent random tier. Higher base prices favor higher tiers. From the paid items on sale, the migration picks one Legendary per 50 items, rounding up, weighted by base price. It skips gear that cannot accommodate another owner within the three-copy cap. All existing purchases, equipment and base prices are preserved.

The store applies the same multiplier to the regular and sale prices, rounded to whole credits. Common is 1×, Uncommon 1.1×, Rare 1.25×, Epic 1.5× and Legendary 2×. Super admins edit base prices and can preview the final price before saving. User-facing API prices already include rarity.

The weekly worker issues a new Prism frame and adds a starter item while supplies of new designs last. Each weekly release and each season rollover has a one-in-three chance to include one Legendary. Every Legendary is limited to one, two or three copies across the entire club. Existing owners count toward the limit.

## Casino

Migration `2026-12-22-06.js` adds the casino round ledger. Apply it before deploying the API and web app. The Casino page at `/casino` uses club credits. Bets range from 10 to 1,000 credits in steps of 10. Each deal or roll debits the stake once. Refreshing an unfinished blackjack hand resumes it.

Plinko uses eight independent left or right steps. The dice slider narrows the winning range from 15 of 36 outcomes to 1 of 36. Low and high bets return 2.3× to 34.5× the stake. Exactly seven returns 5.8×. Blackjack uses independent draws, hit or stand, dealer stands on soft 17, and pays 3 to 2 on a natural.

## Live games

Active games, bet outcomes and idle tablets share an authenticated SSE stream per browser tab. The API uses PostgreSQL LISTEN/NOTIFY and needs one persistent, session-capable database connection per API instance. Transaction-mode poolers do not support this listener. Keep response buffering off for `POST /game-events`. The stream carries change notifications only. Clients reload the current state when they reconnect or return to the foreground. The stream and passkey domain update require no additional migrations.

## Optional Slack quick games

For JobTread, [JTSpike](https://api.slack.com/apps/A0CUTNYK329) is already installed. Invite `@JTSpike` to the game channel. For another workspace, create an app from [the Slack manifest](api/slack-manifest.yaml) in [Slack app settings](https://api.slack.com/apps), or merge the command, scopes and interactivity settings into an existing app. Change both request URLs if using a different API host. Install or reinstall it in the workspace and invite the bot to the game channel.

Set `SLACK_TEAM_ID` to the workspace ID (already configured for JobTread in the API Fly config). Set `SLACK_SIGNING_SECRET` and `SLACK_BOT_TOKEN` as API secrets using the signing secret in Basic Information and the Bot User OAuth Token from OAuth & Permissions. Restart the API. Leave them unset to keep quick games disabled. The existing `SLACK_WEBHOOK_URL` is separate. Quick games require an active Slack workspace member with a confirmed email and an active JTSpike account. By default the bot matches the confirmed address to a single player on an allowed domain.

If your Slack email differs from your JTSpike sign-in address, run `/qg link` in Slack. Under **Profile → Settings → Slack quick games**, enter the email on your Slack profile and the private code within 10 minutes. Personal addresses are supported here. Linked players match by workspace, Slack user ID and confirmed email. Use **Change** to verify a new address or **Unlink** to restore default matching. This does not change your JTSpike sign-in email.

Migration `2026-12-22-07.js` adds Slack account links and expiring verification codes. The existing `/qg` installation has the required permissions.

Use `/qg` to start or join a 30-minute lobby in the channel. The same message updates when someone taps Join or Leave. Players can also use `/qg leave`. After 10 minutes without a new join, an open lobby posts a separate message such as **Need 2 players**. Each successful join resets the timer. Empty or expired lobbies stop reminders. The fourth player starts a random best-of-three, and a separate message mentions all four Slack users grouped by team. Both the roster and the start message show each team's opening odds. **Place your bets** opens that series' bet slip when all four players are ranked and betting is still open.

Leave the tablet signed in with its admin account on the Match room page. An idle room opens a new match started in Slack or on another device via SSE. Returning to the room keeps that match available under Resume game. Each side of the scoreboard uses a court equipped by one of its players, and the winners’ court fills the results screen.
