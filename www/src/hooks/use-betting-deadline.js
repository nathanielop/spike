import { useEffect } from 'endr';

export default (series, refresh) => {
  const deadline = Math.min(
    ...series
      .filter(match => match?.bettingStatus === 'open')
      .map(match => Date.parse(match.createdAt) + 300000)
      .filter(time => time > Date.now())
  );
  useEffect(() => {
    if (!Number.isFinite(deadline)) return;
    const timer = globalThis.setTimeout(refresh, deadline - Date.now() + 100);
    return () => globalThis.clearTimeout(timer);
  }, [deadline, refresh]);
};
