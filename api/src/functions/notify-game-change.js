export default (tx, playerId = '') =>
  tx.raw("select pg_notify('jtspike_games', ?)", [playerId]);
