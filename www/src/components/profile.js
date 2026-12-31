import clsx from 'clsx';
import { useEffect, useRef, useState } from 'endr';
import { DateTime } from 'luxon';

import ActiveGames from '#src/components/active-games.js';
import BetHistory from '#src/components/bet-history.js';
import ClaimDailyRewardOverlay from '#src/components/claim-daily-reward-overlay.js';
import ClubHeader from '#src/components/club-header.js';
import DepartmentSettings from '#src/components/department-settings.js';
import BackpackIcon from '#src/components/icons/backpack.js';
import ChartColumnIcon from '#src/components/icons/chart-column.js';
import ChevronRightIcon from '#src/components/icons/chevron-right.js';
import CrosshairIcon from '#src/components/icons/crosshair.js';
import DiceIcon from '#src/components/icons/dice.js';
import EllipsisIcon from '#src/components/icons/ellipsis.js';
import LogOutIcon from '#src/components/icons/log-out.js';
import MarketIcon from '#src/components/icons/market.js';
import ReceiptIcon from '#src/components/icons/receipt.js';
import SettingsIcon from '#src/components/icons/settings.js';
import SquareCheckIcon from '#src/components/icons/square-check.js';
import SquareIcon from '#src/components/icons/square.js';
import SwordsIcon from '#src/components/icons/swords.js';
import Input from '#src/components/input.js';
import Inventory from '#src/components/inventory.js';
import LoadingArea from '#src/components/loading-area.js';
import Market from '#src/components/market/index.js';
import NewYearReward from '#src/components/new-year-reward.js';
import Notice from '#src/components/notice.js';
import PasskeySettings from '#src/components/passkey-settings.js';
import PlaceBetOverlay from '#src/components/place-bet-overlay.js';
import PlaceBountyOverlay from '#src/components/place-bounty-overlay.js';
import PlayerSummary from '#src/components/player-summary.js';
import ProfileStats from '#src/components/profile-stats.js';
import SlackSettings from '#src/components/slack-settings.js';
import Tooltip from '#src/components/tooltip.js';
import UserAvatar from '#src/components/user-avatar.js';
import disk from '#src/constants/disk.js';
import history from '#src/constants/history.js';
import notificationsApi from '#src/constants/notifications.js';
import pave from '#src/constants/pave.js';
import equippedCourt from '#src/functions/equipped-court.js';
import formatNumberWithUnit from '#src/functions/format-number-with-unit.js';
import formatNumber from '#src/functions/format-number.js';
import titleize from '#src/functions/titleize.js';
import useAsync from '#src/hooks/use-async.js';
import useNotification from '#src/hooks/use-notification.js';
import usePave from '#src/hooks/use-pave.js';
import useRootContext from '#src/hooks/use-root-context.js';
import useToggle from '#src/hooks/use-toggle.js';

const { window, Set } = globalThis;

const tabs = [
  { name: 'home', Icon: SwordsIcon },
  { name: 'bets', Icon: ReceiptIcon },
  { name: 'market', Icon: MarketIcon },
  { name: 'casino', Icon: DiceIcon },
  { name: 'inventory', Icon: BackpackIcon },
  { name: 'leaderboard', Icon: CrosshairIcon },
  { name: 'stats', Icon: ChartColumnIcon },
  { name: 'settings', Icon: SettingsIcon }
];

const tabNames = new Set(tabs.map(({ name }) => name));

// Tabs are driven by the URL path so individual tabs are shareable:
//   /profile            -> home
//   /profile/<tab>      -> that tab
const tabFromPathname = pathname => {
  const segment = pathname.replace(/^\/profile\/?/, '').split('/')[0];
  return tabNames.has(segment) ? segment : 'home';
};

const pathForTab = name =>
  name === 'casino'
    ? '/casino'
    : name === 'home'
      ? '/profile'
      : `/profile/${name}`;

// Approximate minimum width (px) a vertical tab needs before its label starts
// to feel cramped. Used to decide how many tabs fit before spilling into the
// overflow (…) menu.
const MIN_TAB_WIDTH = 60;

// Bottom tab bar for mobile. Tabs are laid out vertically (icon over label) and
// only as many as comfortably fit are shown inline; the rest collapse into an
// ellipsis menu so the bar never overflows or scrolls.
const MobileTabBar = ({ tab, setTab }) => {
  const containerRef = useRef(null);
  const [width, setWidth] = useState(window.innerWidth);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setWidth(el.clientWidth);
    update();
    const observer = new window.ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Reserve one slot for the ellipsis button whenever everything can't fit.
  const maxSlots = Math.max(1, Math.floor(width / MIN_TAB_WIDTH));
  const overflowing = tabs.length > maxSlots;
  const visibleTabs = overflowing ? tabs.slice(0, maxSlots - 1) : tabs;
  const overflowTabs = overflowing ? tabs.slice(maxSlots - 1) : [];
  const activeOverflowed = overflowTabs.some(({ name }) => name === tab);

  const renderTab = ({ name, Icon }) => (
    <div
      key={name}
      className={clsx(
        'flex flex-col items-center justify-center gap-0.5 flex-1 min-w-0 px-1 py-2 cursor-pointer border-t-2 transition-colors',
        tab === name
          ? 'border-blue-500 text-blue-700 font-semibold'
          : 'border-transparent text-gray-500'
      )}
      onclick={() => setTab(name)}
    >
      <Icon className='w-5 h-5 shrink-0' />
      <span className='text-[10px] leading-none truncate max-w-full'>
        {titleize(name)}
      </span>
    </div>
  );

  return (
    <div
      ref={containerRef}
      className='mobile-tabs md:hidden fixed bottom-0 inset-x-0 z-30 flex border-t border-gray-200 bg-white'
    >
      {visibleTabs.map(renderTab)}
      {overflowing && (
        <div
          className={clsx(
            'flex flex-col items-center justify-center gap-0.5 flex-1 min-w-0 px-1 py-2 cursor-pointer border-t-2 transition-colors',
            activeOverflowed || menuOpen
              ? 'border-blue-500 text-blue-700 font-semibold'
              : 'border-transparent text-gray-500'
          )}
          onclick={() => setMenuOpen(o => !o)}
        >
          <EllipsisIcon className='w-5 h-5 shrink-0' />
          <span className='text-[10px] leading-none'>More</span>
        </div>
      )}
      {menuOpen && (
        <>
          <div
            className='fixed inset-0 z-40'
            onclick={() => setMenuOpen(false)}
          />
          <div className='absolute z-50 bottom-full right-1 mb-1 min-w-40 rounded-lg border border-gray-200 bg-white shadow-lg overflow-hidden'>
            {overflowTabs.map(({ name, Icon }) => (
              <div
                key={name}
                className={clsx(
                  'flex items-center gap-2 px-3 py-2.5 cursor-pointer text-sm',
                  tab === name
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-gray-700 hover:bg-gray-50'
                )}
                onclick={() => {
                  setTab(name);
                  setMenuOpen(false);
                }}
              >
                <Icon className='w-4 h-4 shrink-0' />
                <span>{titleize(name)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

/** @param {string | null} dt */
const formatDate = dt =>
  dt && DateTime.fromISO(dt).toLocaleString(DateTime.DATE_SHORT);

const Result = ({ player, series }) => {
  const [isOpen, , , toggle] = useToggle();
  const { games, teams } = series;

  const [playerTeam, opposingTeam] = [...teams].sort(a =>
    a.players.some(({ id }) => id === player.id) ? -1 : 1
  );

  const {
    [playerTeam.id]: gamesByPlayerTeam = [],
    [opposingTeam.id]: gamesByOpposingTeam = []
  } = games.reduce((obj, game) => {
    const teamId = game.winningTeamId;
    if (!teamId) return obj;
    return { ...obj, [teamId]: [...(obj[teamId] ?? []), game] };
  }, {});

  return (
    <div className='border-t' key={series.id}>
      <div
        className={clsx(
          'grid grid-cols-4 group',
          isOpen && 'border-b',
          series.games.length && 'cursor-pointer hover:bg-gray-50'
        )}
        onclick={series.games.length > 0 ? toggle : undefined}
      >
        <div className='p-2 col-span-3 flex items-center gap-2'>
          <ChevronRightIcon
            className={clsx(
              'inline-block align-[-0.125rem] h-4 transition-[all] w-4',
              isOpen && 'rotate-90',
              !series.games.length && 'invisible'
            )}
          />
          <div
            className={clsx(
              'w-4 text-center font-bold',
              gamesByPlayerTeam.length > gamesByOpposingTeam.length
                ? 'text-green-500'
                : gamesByPlayerTeam.length !== gamesByOpposingTeam.length
                  ? 'text-red-500'
                  : 'text-gray-500'
            )}
          >
            {gamesByPlayerTeam.length > gamesByOpposingTeam.length
              ? 'W'
              : gamesByPlayerTeam.length !== gamesByOpposingTeam.length
                ? 'L'
                : '-'}
          </div>
          <div className='flex items-center gap-0.5'>
            <div className='flex gap-1'>
              {playerTeam.players.map(player => (
                <Tooltip key={player.id} tooltip={player.name}>
                  <UserAvatar
                    resetRounding
                    resetShadow
                    player={player}
                    className='h-6 w-6 rounded border'
                  />
                </Tooltip>
              ))}
            </div>
            <div
              className={clsx(
                'font-semibold w-5 text-center',
                gamesByPlayerTeam.length > gamesByOpposingTeam.length
                  ? 'text-green-500'
                  : gamesByPlayerTeam.length !== gamesByOpposingTeam.length
                    ? 'text-red-500'
                    : 'text-gray-500'
              )}
            >
              {gamesByPlayerTeam.length}
            </div>
          </div>
          <div>-</div>
          <div className='flex items-center gap-0.5'>
            <div
              className={clsx(
                'font-semibold w-5 text-center',
                gamesByPlayerTeam.length < gamesByOpposingTeam.length
                  ? 'text-green-500'
                  : gamesByPlayerTeam.length !== gamesByOpposingTeam.length
                    ? 'text-red-500'
                    : 'text-gray-500'
              )}
            >
              {gamesByOpposingTeam.length}
            </div>
            <div className='flex gap-1'>
              {opposingTeam.players.map(player => (
                <Tooltip key={player.id} tooltip={player.name}>
                  <UserAvatar
                    resetRounding
                    resetShadow
                    player={player}
                    className='h-6 w-6 rounded border'
                  />
                </Tooltip>
              ))}
            </div>
          </div>
        </div>
        <div className='p-2 flex items-center'>
          {formatDate(series.completedAt)}
        </div>
      </div>
      {isOpen && (
        <div className='p-2 pl-14 space-y-2'>
          {series.games.map(game => {
            const { winningTeamId } = game;
            return (
              <div key={game.id} className='flex items-center gap-2'>
                <div className='flex items-center gap-0.5'>
                  <div className='flex gap-1'>
                    {playerTeam.players.map(player => (
                      <Tooltip key={player.id} tooltip={player.name}>
                        <UserAvatar
                          resetRounding
                          resetShadow
                          player={player}
                          className='h-6 w-6 rounded border'
                        />
                      </Tooltip>
                    ))}
                  </div>
                  <div
                    className={clsx(
                      'font-semibold w-5 text-center',
                      winningTeamId === playerTeam.id
                        ? 'text-green-500'
                        : 'text-red-500'
                    )}
                  >
                    {winningTeamId === playerTeam.id
                      ? game.winningTeamScore
                      : game.losingTeamScore}
                  </div>
                </div>
                <div>-</div>
                <div className='flex items-center gap-0.5'>
                  <div
                    className={clsx(
                      'font-semibold w-5 text-center',
                      winningTeamId !== playerTeam.id
                        ? 'text-green-500'
                        : 'text-red-500'
                    )}
                  >
                    {winningTeamId !== playerTeam.id
                      ? game.winningTeamScore
                      : game.losingTeamScore}
                  </div>
                  <div className='flex gap-1'>
                    {opposingTeam.players.map(player => (
                      <Tooltip key={player.id} tooltip={player.name}>
                        <UserAvatar
                          resetRounding
                          resetShadow
                          player={player}
                          className='h-6 w-6 rounded border'
                        />
                      </Tooltip>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ({ reload }) => {
  const {
    player,
    grant,
    location,
    location: { pathname, query: { bet, seriesId } = {} },
    season
  } = useRootContext();
  const tab = tabFromPathname(pathname);
  const setTab = name => history.push(pathForTab(name));

  const leaderboardTab = location.query?.board ?? 'season';
  const setLeaderboardTab = board =>
    history.push(
      `/profile/leaderboard${board === 'season' ? '' : `?board=${board}`}`,
      false
    );

  const signOut = async () => {
    try {
      await pave.execute({ query: { deleteGrant: { $: { id: grant.id } } } });
    } finally {
      disk.set('grantKey', null);
      disk.set('paveCache', null);
      window.location.replace('/login');
    }
  };
  const [placingBountyOnPlayer, setPlacingBountyOnPlayer] = useState(undefined);

  const [details, setDetails] = useState({
    isActive: player.isActive,
    name: player.name,
    nickname: player.nickname
  });

  const {
    data: profileData,
    error: profileDataError,
    isLoading: profileDataIsLoading,
    execute: reloadProfileData
  } = usePave({
    query: {
      newYearReward: { drop: {}, amount: {}, expiresAt: {} },
      marketReward: {
        _: 'newYearReward',
        $: { drop: 'market' },
        drop: {},
        amount: {},
        expiresAt: {}
      },
      players: {
        $: { sortBy: { field: 'points' } },
        id: {},
        name: {},
        avatarUrl: {},
        points: {}
      },
      allTimePlayers: {
        _: 'players',
        $: { sortBy: { field: 'elo' } },
        id: {},
        name: {},
        avatarUrl: {},
        elo: {},
        rank: {}
      },
      moneyPlayers: {
        _: 'players',
        $: { activeOnly: false, sortBy: { field: 'credits' } },
        id: {},
        name: {},
        credits: {},
        avatarUrl: {}
      },
      bountyPlayers: {
        _: 'players',
        $: { activeOnly: false, sortBy: { field: 'totalBounties' } },
        id: {},
        name: {},
        totalBounties: {},
        avatarUrl: {}
      },
      player: {
        $: { id: player.id },
        dailyRewardLastClaimedAt: {},
        isSuperAdmin: {},
        id: {},
        isActive: {},
        items: {
          item: {
            id: {},
            name: {},
            type: {},
            limitedTo: {},
            rarity: {},
            description: {},
            attributes: {}
          },
          isEquipped: {}
        },
        credits: {},
        name: {},
        points: {},
        avatarUrl: { $: { size: 200 } },
        stats: { wins: {}, losses: {}, winRate: {}, rank: {} },
        bets: {
          id: {},
          amount: {},
          isActive: {},
          paidOutAmount: {},
          quotedProfit: {},
          teamName: {},
          picksWinner: {},
          pointProps: { game: {}, line: {}, side: {} },
          isBoosted: {},
          createdAt: {}
        },
        series: {
          id: {},
          completedAt: {},
          bestOf: {},
          teams: { id: {}, players: { id: {}, name: {}, avatarUrl: {} } },
          games: {
            id: {},
            losingTeamScore: {},
            winningTeamScore: {},
            winningTeamId: {}
          }
        }
      }
    }
  });

  const gift = profileData?.marketReward ?? profileData?.newYearReward;
  const [giftIsOpen, openGift, closeGift] = useToggle(gift?.drop);
  const expiresAt = gift?.expiresAt;
  useEffect(() => {
    if (!expiresAt) return;
    const timeout = window.setTimeout(
      reloadProfileData,
      Math.max(1000, Date.parse(expiresAt) - Date.now() + 100)
    );
    window.addEventListener('focus', reloadProfileData);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('focus', reloadProfileData);
    };
  }, [expiresAt, reloadProfileData]);
  const [dailyRewardIsOpen, , closeDailyReward] = useToggle(
    profileData &&
      (!profileData.player.dailyRewardLastClaimedAt ||
        new Date(profileData.player.dailyRewardLastClaimedAt) <
          DateTime.now().setZone('America/Chicago').startOf('day').toJSDate())
  );

  const { execute, error } = useAsync(async () => {
    if (
      details.password?.trim() &&
      details.password !== details.passwordConfirmation
    ) {
      throw new Error('Passwords do not match');
    }

    await pave.execute({
      query: {
        updatePlayer: {
          $: {
            id: player.id,
            isActive: details.isActive,
            name: details.name,
            nickname: details.nickname,
            ...(details.password?.trim() && { password: details.password })
          }
        }
      }
    });

    notificationsApi.add({
      type: 'success',
      children: 'Profile settings updated successfully.'
    });

    reloadProfileData();
    reload();
  });
  useNotification(error);

  const {
    execute: updateEquippedItems,
    error: updateEquippedItemsError,
    isLoading: isEquipping
  } = useAsync(async item => {
    await pave.execute({
      query: {
        updatePlayer: {
          $: {
            id: player.id,
            equippedItemIds: profileData.player.items.flatMap(
              ({ item: { id, type }, isEquipped }) => {
                if (id === item.id) return !isEquipped ? id : [];
                return isEquipped && type !== item.type ? id : [];
              }
            )
          }
        }
      }
    });
    await reloadProfileData();
  });
  useNotification(updateEquippedItemsError);

  const historySeries =
    profileData?.player.series.filter(
      series => series.completedAt && series.games.length
    ) ?? [];

  if (!profileData && profileDataIsLoading) {
    return <LoadingArea className='absolute inset-0' />;
  }

  return (
    <div
      className='profile-shell'
      data-court={equippedCourt(profileData?.player)}
    >
      <ClubHeader credits={profileData?.player.credits} />
      <MobileTabBar tab={tab} setTab={setTab} />
      <div className='wrap dashboard'>
        <nav className='profile-nav'>
          {tabs.map(({ name, Icon }) => (
            <button
              key={name}
              aria-current={tab === name ? 'page' : undefined}
              onclick={() => setTab(name)}
            >
              <Icon className='w-5 h-5' />
              {titleize(name)}
            </button>
          ))}
          <button onclick={signOut}>
            <LogOutIcon className='w-5 h-5' />
            Sign out
          </button>
        </nav>
        <div className='profile-content min-w-0'>
          {profileDataError && <Notice>{profileDataError}</Notice>}
          {profileData && (
            <>
              {tab === 'home' ? (
                <div className='space-y-4'>
                  {gift && !giftIsOpen && (
                    <button className='primary w-full' onclick={openGift}>
                      Happy New Year · Claim {formatNumber(gift.amount)} credits
                    </button>
                  )}
                  <PlayerSummary player={profileData.player} season={season} />
                  <ActiveGames />
                  <h2 className='text-xl font-bold pt-3'>Match history</h2>
                  <div className='bg-white border rounded w-full'>
                    <div className='grid grid-cols-4'>
                      <div className='p-2 col-span-3'>Result</div>
                      <div className='p-2'>Played On</div>
                    </div>
                    {!historySeries.length && (
                      <div className='px-4 py-12 text-center w-full border-t'>
                        No games played yet
                      </div>
                    )}
                    {historySeries.map(series => (
                      <Result key={series.id} series={series} player={player} />
                    ))}
                  </div>
                </div>
              ) : tab === 'bets' ? (
                <BetHistory
                  bets={profileData.player.bets}
                  refresh={reloadProfileData}
                />
              ) : tab === 'market' ? (
                <Market
                  key={profileData.player.dailyRewardLastClaimedAt}
                  refresh={reloadProfileData}
                  profileCredits={profileData.player.credits}
                />
              ) : tab === 'inventory' ? (
                <Inventory
                  player={profileData.player}
                  onEquip={updateEquippedItems}
                  busy={isEquipping}
                />
              ) : tab === 'leaderboard' ? (
                <div className='space-y-4'>
                  <h1 className='text-2xl font-bold text-gray-800'>
                    Leaderboard
                  </h1>
                  <div className='flex items-center gap-x-2 flex-wrap justify-between'>
                    <div className='flex items-center gap-2'>
                      <div className='flex'>
                        <div
                          className={clsx(
                            'px-2 py-1 border-y border text-xs rounded-l cursor-pointer hover:bg-gray-50',
                            leaderboardTab === 'season' && 'shadow-inner'
                          )}
                          onclick={() => setLeaderboardTab('season')}
                        >
                          Season
                        </div>
                        <div
                          className={clsx(
                            'px-2 py-1 border-y border-r text-xs cursor-pointer hover:bg-gray-50',
                            leaderboardTab === 'allTime' && 'shadow-inner'
                          )}
                          onclick={() => setLeaderboardTab('allTime')}
                        >
                          All-Time
                        </div>
                        <div
                          className={clsx(
                            'px-2 py-1 border-y text-xs cursor-pointer hover:bg-gray-50',
                            leaderboardTab === 'money' && 'shadow-inner'
                          )}
                          onclick={() => setLeaderboardTab('money')}
                        >
                          Money
                        </div>
                        <div
                          className={clsx(
                            'px-2 py-1 border-y border-x text-xs rounded-r cursor-pointer hover:bg-gray-50',
                            leaderboardTab === 'bounties' && 'shadow-inner'
                          )}
                          onclick={() => setLeaderboardTab('bounties')}
                        >
                          Bounties
                        </div>
                      </div>
                    </div>
                    {leaderboardTab === 'season' && (
                      <div className='font-medium text-orange-500 text-right whitespace-nowrap'>
                        {formatNumber(profileData.player.points)} points
                      </div>
                    )}
                  </div>
                  {leaderboardTab === 'season' && (
                    <div className='font-light text-sm text-gray-500'>
                      Ends {new Date(season.endsAt).toLocaleDateString()}
                    </div>
                  )}
                  <div className='bg-white border rounded w-full'>
                    <div className='grid grid-cols-4 font-semibold'>
                      <div className='p-2 col-span-3'>Player</div>
                      <div className='p-2 text-right'>
                        {leaderboardTab === 'allTime'
                          ? 'Rank'
                          : leaderboardTab === 'money'
                            ? 'Credits'
                            : leaderboardTab === 'bounties'
                              ? 'Total Bounty'
                              : 'Points'}
                      </div>
                    </div>
                    {(leaderboardTab === 'season'
                      ? profileData.players
                      : leaderboardTab === 'money'
                        ? profileData.moneyPlayers
                        : leaderboardTab === 'allTime'
                          ? profileData.allTimePlayers
                          : profileData.bountyPlayers
                    ).map((player, i) => (
                      <div
                        className='border-t group grid grid-cols-4'
                        key={`${leaderboardTab}:${player.id}`}
                      >
                        <div className='p-2 flex items-center gap-2 col-span-3'>
                          <UserAvatar
                            player={player}
                            resetShadow
                            resetRounding
                            textClassName='text-[5px]'
                            className='border rounded h-6 w-6'
                          />
                          <div
                            className={clsx(
                              player.id === profileData.player.id &&
                                'font-semibold'
                            )}
                          >
                            {player.name}
                          </div>
                          {player.id !== profileData.player.id &&
                            leaderboardTab !== 'bounties' && (
                              <a
                                onclick={() => setPlacingBountyOnPlayer(player)}
                                className='block md:group-hover:visible md:invisible cursor-pointer text-orange-500 hover:text-orange-600'
                              >
                                <CrosshairIcon className='h-4 inline-block text-orange-500 align-[-0.125rem]' />{' '}
                                Place Bounty
                              </a>
                            )}
                        </div>
                        <div className='p-2 text-right'>
                          <Tooltip
                            tooltip={
                              leaderboardTab === 'allTime'
                                ? `${formatNumber(player.elo)} - ${player.rank ? titleize(player.rank) : 'Unranked'}`
                                : undefined
                            }
                          >
                            {leaderboardTab === 'season' ? (
                              <>
                                {i === 0
                                  ? '🥇 '
                                  : i === 1
                                    ? '🥈 '
                                    : i === 2
                                      ? '🥉 '
                                      : ''}
                                {formatNumber(player.points)}
                              </>
                            ) : leaderboardTab === 'money' ? (
                              formatNumberWithUnit(player.credits)
                            ) : leaderboardTab === 'bounties' ? (
                              formatNumberWithUnit(player.totalBounties)
                            ) : player.rank ? (
                              titleize(player.rank)
                            ) : (
                              'Unranked'
                            )}
                          </Tooltip>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : tab === 'stats' ? (
                <ProfileStats />
              ) : (
                <div className='space-y-4'>
                  <h1 className='text-2xl font-bold text-gray-800'>Settings</h1>
                  <PasskeySettings />
                  <SlackSettings />
                  {profileData.player.isSuperAdmin && <DepartmentSettings />}
                  <form
                    autocomplete='off'
                    onsubmit={ev => {
                      ev.preventDefault();
                      execute();
                    }}
                    className='panel p-5 space-y-4 w-full account-settings'
                  >
                    <h2 className='text-xl font-bold'>Player details</h2>
                    <Input
                      placeholder='Name'
                      required
                      className='w-full'
                      autocomplete='spikeball-name'
                      value={details.name ?? ''}
                      onchange={({ target: { value } }) =>
                        setDetails(prev => ({ ...prev, name: value }))
                      }
                    />
                    <Input
                      placeholder='Nickname'
                      className='w-full'
                      autocomplete='spikeball-nickname'
                      value={details.nickname ?? ''}
                      onchange={({ target: { value } }) =>
                        setDetails(prev => ({ ...prev, nickname: value }))
                      }
                    />
                    <Input
                      placeholder='Password'
                      className='w-full'
                      autocomplete='spikeball-password'
                      value={details.password ?? ''}
                      type='password'
                      onchange={({ target: { value } }) =>
                        setDetails(prev => ({ ...prev, password: value }))
                      }
                    />
                    <Input
                      placeholder='Confirm Password'
                      className='w-full'
                      autocomplete='spikeball-password-confirmation'
                      value={details.passwordConfirmation ?? ''}
                      type='password'
                      onchange={({ target: { value } }) =>
                        setDetails(prev => ({
                          ...prev,
                          passwordConfirmation: value
                        }))
                      }
                    />
                    <label className='relative flex items-center gap-1'>
                      {details.isActive ? <SquareCheckIcon /> : <SquareIcon />}
                      <div>Active</div>
                      <input
                        className='absolute inset-0 cursor-pointer'
                        type='checkbox'
                        checked={details.isActive}
                        onchange={({ target: { checked } }) =>
                          setDetails(prev => ({ ...prev, isActive: checked }))
                        }
                      />
                    </label>
                    <button type='submit' className='primary'>
                      Save changes
                    </button>
                  </form>
                  <button className='secondary md:!hidden' onclick={signOut}>
                    Sign out
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      {gift && giftIsOpen && !bet && (
        <NewYearReward
          key={gift.drop}
          reward={gift}
          onClose={closeGift}
          refresh={reloadProfileData}
        />
      )}
      {dailyRewardIsOpen && !bet && !(gift && giftIsOpen) && (
        <ClaimDailyRewardOverlay
          onClose={closeDailyReward}
          onClaimed={reloadProfileData}
        />
      )}
      {placingBountyOnPlayer && (
        <PlaceBountyOverlay
          onClose={() => setPlacingBountyOnPlayer(undefined)}
          onPlaced={reloadProfileData}
          placingOnPlayer={placingBountyOnPlayer}
        />
      )}
      {bet && (
        <PlaceBetOverlay
          seriesId={seriesId}
          onPlaced={reloadProfileData}
          onClose={() => history.replace(pathname)}
        />
      )}
    </div>
  );
};
