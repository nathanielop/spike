# JTSpike

*Make sure you've included the provided privkey.pem and fullchain.pem in dev/src to avoid SSL Certificate errors!*

cd dev && bin/up

## Deploying the club update

1. Check the target database's `knex_migrations` table and take a backup. The migration runner applies all pending files. If `2026-07-02-00.js` is still pending, review it first. It irreversibly rescales existing balances, bounties and store prices.
2. Use the new API checkout with its dependencies installed and the target API environment loaded. From the repository root run `cd api && bin/migrate` once. The Fly configuration does not run this command automatically.
3. Deploy the API, then the web app. Keep `APP_URL` set to `https://www.jtspike.com` in production. New passkeys use `jtspike.com` and work on both the base domain and www. For older credentials, select **Use an older www.jtspike.com passkey** on www, then add a new key in Settings. Browsers supporting related origins can also use the older key on the base domain once the updated web server is deployed. Passwords still work.

The first five December 22 migrations add passkeys and challenges (`-00`), nine store items (`-01`), fixed odds and weekly boosts (`-02`), the quick game queue, lobbies and membership (`-03`), and 60 collectibles (`-04`). The collection includes 24 animated frames, 12 hats, 16 badges and eight courts. Migration `2026-12-22-05.js` updates the descriptions for Match Day and Round Trip. Existing items and purchases stay in place. The API's existing season worker adds a badge and two frames on each rollover. No separate cron service is required.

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

Use `/qg` to start or join a 30-minute lobby in the channel. The same message updates when someone taps Join or Leave. Players can also use `/qg leave`. The fourth player starts a random best-of-three. Leave the tablet signed in with its admin account on the Match room page. An idle room opens a new match started in Slack or on another device via SSE. Returning to the room keeps that match available under Resume game. Each side of the scoreboard uses a court equipped by one of its players, and the winners’ court fills the results screen.
