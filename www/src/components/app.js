import Home from '#src/components/home.js';
import LoadingArea from '#src/components/loading-area.js';
import Notice from '#src/components/notice.js';
import equippedCourt from '#src/functions/equipped-court.js';
import usePave from '#src/hooks/use-pave.js';
import useRootContext from '#src/hooks/use-root-context.js';

export default () => {
  const { player } = useRootContext();
  const { data, error, isLoading, execute } = usePave({
    query: {
      players: {
        $: { size: 100 },
        id: {},
        name: {},
        nickname: {},
        rosterRecord: {
          wins: {},
          losses: {},
          rank: {},
          winStreak: {},
          lossStreak: {}
        },
        avatarUrl: { $: { size: 200 } },
        activeBounties: { id: {} },
        items: { item: { id: {}, type: {}, attributes: {} }, isEquipped: {} }
      }
    }
  });

  return (
    <>
      {isLoading && <LoadingArea />}
      {error && <Notice>{error}</Notice>}
      {data && (
        <div
          data-court={equippedCourt(data.players.find(p => p.id === player.id))}
        >
          <Home players={data.players} reload={execute} />
        </div>
      )}
    </>
  );
};
