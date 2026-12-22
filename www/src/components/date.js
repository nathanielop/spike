import { DateTime } from 'luxon';

// @eslint-disable-next-line import/no-named-export
export const DateComponent = ({ children }) => {
  if (!children) return;

  const dt = DateTime.fromISO(children, { zone: 'utc' });
  if (!dt.isValid) return;
  const now = DateTime.now();

  return (
    <time datetime={dt.toISO()}>
      {dt.toISODate() === now.toISODate()
        ? `Today at ${dt.toFormat('hh:mma')}`
        : dt.toISODate() === now.minus({ days: 1 }).toISODate()
          ? `Yesterday at ${dt.toFormat('h:mma')}`
          : dt.hasSame(now, 'year')
            ? dt.toFormat('ccc, LLLL dd h:mma')
            : dt.toFormat('ccc, LLLL dd, yyyy at h:mma')}
    </time>
  );
};
