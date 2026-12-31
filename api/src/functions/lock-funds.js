export default tx =>
  tx.raw("select pg_advisory_xact_lock(hashtextextended('market:funds', 0))");
