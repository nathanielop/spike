export default {
  id: {},
  completedAt: {},
  bestOf: {},
  games: { id: {}, completedAt: {}, winningTeamId: {} },
  teamRecords: { teamId: {}, wins: {}, losses: {}, headToHeadWins: {} },
  teams: {
    id: {},
    players: {
      id: {},
      name: {},
      avatarUrl: { $: { size: 200 } },
      activeBounties: { id: {} },
      items: {
        item: { id: {}, type: {}, attributes: {} },
        isEquipped: {}
      }
    }
  }
};
