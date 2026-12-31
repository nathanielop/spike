export default ({ sort, onSort, label }) => (
  <div
    className='market-row market-head'
    role='group'
    aria-label='Sort listings'
  >
    {Object.entries({
      name: label,
      price: 'Price',
      change: 'Week %',
      value: 'Holding'
    }).map(([field, label]) => {
      const active = sort.field === field;
      const descending = active ? !sort.descending : field !== 'name';
      return (
        <button
          key={field}
          type='button'
          aria-pressed={String(active)}
          title={`Sort ${label} ${descending ? 'descending' : 'ascending'}`}
          onclick={() => onSort({ field, descending })}
        >
          {label}
          <span aria-hidden='true'>
            {active ? (sort.descending ? '↓' : '↑') : '↕'}
          </span>
          {active && (
            <span className='sr-only'>
              {sort.descending ? 'sorted descending' : 'sorted ascending'}
            </span>
          )}
        </button>
      );
    })}
    <span />
  </div>
);
