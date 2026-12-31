import { useEffect, useState } from 'endr';
import { DateTime } from 'luxon';

const today = () => DateTime.now().setZone('America/Chicago').startOf('day');

export default () => {
  const [day, setDay] = useState(today);
  useEffect(() => {
    const update = () => setDay(today());
    const timer = globalThis.setTimeout(
      update,
      day.plus({ days: 1 }).toMillis() - Date.now() + 100
    );
    globalThis.document.addEventListener('visibilitychange', update);
    return () => {
      globalThis.clearTimeout(timer);
      globalThis.document.removeEventListener('visibilitychange', update);
    };
  }, [day]);
  return day;
};
