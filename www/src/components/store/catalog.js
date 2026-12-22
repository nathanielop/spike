import { useEffect, useRef, useState } from 'endr';

import Input from '#src/components/input.js';
import FeaturedSet from '#src/components/store/featured-set.js';
import ItemCard from '#src/components/store/item-card.js';
import titleize from '#src/functions/titleize.js';

export default ({
  items,
  rarities,
  player,
  cart,
  owned,
  onSelect,
  onAdd,
  hidden
}) => {
  const catalog = useRef();
  const [filters, setFilters] = useState({});
  const [showFilters, setShowFilters] = useState(false);
  useEffect(() => {
    if (catalog.current.getBoundingClientRect().top < 0) {
      catalog.current.scrollIntoView();
    }
  }, [filters, showFilters]);

  const update = change => setFilters({ ...filters, ...change });
  const {
    search = '',
    type = '',
    rarity = '',
    min = '',
    max = '',
    affordable,
    unowned,
    sort
  } = filters;
  const cost = item => item.discountedPrice ?? item.price;
  const categories = {
    avatarEffect: 'Frames',
    hat: 'Hats',
    badge: 'Badges',
    theme: 'Courts'
  };
  const ranks = rarities.map(tier => tier.name);
  const results = items
    .filter(
      item =>
        (!type || item.type === type) &&
        (!rarity || item.rarity === rarity) &&
        (!unowned || !owned.has(item.id)) &&
        (!affordable || cost(item) <= player.credits) &&
        (min === '' || cost(item) >= Number(min)) &&
        (max === '' || cost(item) <= Number(max)) &&
        [item.name, item.description, item.rarity].some(value =>
          value?.toLowerCase().includes(search.trim().toLowerCase())
        )
    )
    .sort((a, b) => {
      if (a.isForSale !== b.isForSale) return a.isForSale ? -1 : 1;
      if (sort === 'low') return cost(a) - cost(b);
      if (sort === 'high') return cost(b) - cost(a);
      if (sort === 'rarity' && a.rarity !== b.rarity) {
        return ranks.indexOf(b.rarity) - ranks.indexOf(a.rarity);
      }
      if (sort === 'name') return a.name.localeCompare(b.name);
      return (
        b.createdAt.slice(0, 10).localeCompare(a.createdAt.slice(0, 10)) ||
        Object.keys(categories).indexOf(a.type) -
          Object.keys(categories).indexOf(b.type) ||
        (a.type === 'avatarEffect'
          ? Number(!!b.attributes.frame) - Number(!!a.attributes.frame)
          : 0) ||
        cost(b) - cost(a) ||
        a.name.localeCompare(b.name)
      );
    });
  const hasFilters =
    rarity || min !== '' || max !== '' || affordable || unowned || sort;
  return (
    <div ref={catalog} hidden={hidden}>
      {!type && !search.trim() && !hasFilters && !showFilters && (
        <FeaturedSet
          items={items}
          player={player}
          cart={cart}
          owned={owned}
          onAdd={onAdd}
          onSelect={onSelect}
        />
      )}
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
                  <span>
                    {value
                      ? items.filter(i => i.type === value).length
                      : items.length}
                  </span>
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
              rarity: 'Rarest first',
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
          <select
            className='field'
            aria-label='Filter by rarity'
            onchange={e => update({ rarity: e.target.value })}
          >
            <option value='' selected={!rarity}>
              All rarities
            </option>
            {ranks.map(value => (
              <option key={value} value={value} selected={value === rarity}>
                {titleize(value)}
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
      {(hasFilters || search) && (
        <div className='store-results'>
          <span role='status'>
            {results.length} {results.length === 1 ? 'item' : 'items'}
          </span>
          <button className='subtle' onclick={() => setFilters({ type })}>
            Clear filters
          </button>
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
    </div>
  );
};
