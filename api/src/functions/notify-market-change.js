export default (tx, ownerId = '') =>
  tx.raw("select pg_notify('jtspike_market', ?)", [ownerId]);
