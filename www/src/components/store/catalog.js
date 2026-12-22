import { useState } from 'endr';

import Input from '#src/components/input.js';
import ItemCard from '#src/components/store/item-card.js';

export default ({ items, credits, cart, owned, onSelect }) => {
  const [filters, setFilters] = useState({});
  const [showFilters, setShowFilters] = useState(false);
  const update = change => setFilters({ ...filters, ...change });
  const {
    search = '',
    type = '',
    min = '',
    max = '',
    affordable,
    unowned,
    sort
  } = filters;
  const cost = item => item.discountedPrice ?? item.price;
  const categories = {
    hat: 'Hats',
    badge: 'Badges',
    avatarEffect: 'Frames',
    theme: 'Themes'
  };
  const results = items
    .filter(
      item =>
        (!type || item.type === type) &&
        (!unowned || !owned.has(item.id)) &&
        (!affordable || cost(item) <= credits) &&
        (min === '' || cost(item) >= Number(min)) &&
        (max === '' || cost(item) <= Number(max)) &&
        item.name.toLowerCase().includes(search.trim().toLowerCase())
    )
    .sort((a, b) => {
      if (a.isForSale !== b.isForSale) return a.isForSale ? -1 : 1;
      if (sort === 'low') return cost(a) - cost(b);
      if (sort === 'high') return cost(b) - cost(a);
      if (sort === 'name') return a.name.localeCompare(b.name);
      return (
        b.createdAt.slice(0, 10).localeCompare(a.createdAt.slice(0, 10)) ||
        Object.keys(categories).indexOf(a.type) -
          Object.keys(categories).indexOf(b.type) ||
        cost(a) - cost(b)
      );
    });
  const hasFilters = min !== '' || max !== '' || affordable || unowned || sort;
  return (
    <>
      <div className='store-tools'>
        <div className='store-types'>
          {Object.entries({ '': 'All gear', ...categories }).map(
            ([value, label]) =>
              (!value || items.some(item => item.type === value)) && (
                <button
                  key={label}
                  aria-pressed={String(type === value)}
                  onclick={() => update({ type: value })}
                >
                  {label}
                </button>
              )
          )}
        </div>
        <div className='store-search'>
          <Input
            type='search'
            aria-label='Search store'
            placeholder='Search gear'
            value={search}
            oninput={e => update({ search: e.target.value })}
          />
          <button
            aria-expanded={String(showFilters)}
            onclick={() => setShowFilters(!showFilters)}
          >
            <svg
              width='17'
              height='17'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              stroke-width='2'
              aria-hidden='true'
            >
              <path d='M3 7h3m6 0h9M3 17h9m6 0h3' />
              <circle cx='9' cy='7' r='3' />
              <circle cx='15' cy='17' r='3' />
            </svg>
            Filters{hasFilters ? ' •' : ''}
          </button>
        </div>
      </div>
      {showFilters && (
        <div className='store-filters'>
          <select
            className='field'
            aria-label='Sort by'
            onchange={e => update({ sort: e.target.value })}
          >
            {Object.entries({
              '': 'Newest first',
              low: 'Price ↑',
              high: 'Price ↓',
              name: 'Name A–Z'
            }).map(([value, label]) => (
              <option
                key={label}
                value={value}
                selected={(sort ?? '') === value}
              >
                {label}
              </option>
            ))}
          </select>
          <div className='flex gap-2'>
            <Input
              aria-label='Minimum credits'
              type='number'
              min='0'
              placeholder='Min'
              value={min}
              oninput={e => update({ min: e.target.value })}
            />
            <Input
              aria-label='Maximum credits'
              type='number'
              min='0'
              placeholder='Max'
              value={max}
              oninput={e => update({ max: e.target.value })}
            />
          </div>
          <label>
            <input
              type='checkbox'
              checked={!!affordable}
              onchange={() => update({ affordable: !affordable })}
            />
            Within budget
          </label>
          <label>
            <input
              type='checkbox'
              checked={!!unowned}
              onchange={() => update({ unowned: !unowned })}
            />
            Hide owned
          </label>
          <button onclick={() => setFilters({})}>Reset</button>
        </div>
      )}
      {results.length ? (
        <div className='item-grid'>
          {results.map(item => (
            <ItemCard
              key={item.id}
              item={item}
              isOwned={owned.has(item.id)}
              inCart={cart.includes(item)}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : (
        <div className='store-empty'>
          <h3>{items.length ? 'No matching gear' : 'No gear for sale yet'}</h3>
          {!!items.length && (
            <button className='secondary' onclick={() => setFilters({})}>
              Clear all filters
            </button>
          )}
        </div>
      )}
    </>
  );
};
