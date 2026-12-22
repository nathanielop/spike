import { useState } from 'endr';

import CircleCheckIcon from '#src/components/icons/circle-check.js';
import PlusIcon from '#src/components/icons/plus.js';
import StoreIcon from '#src/components/icons/store.js';
import Input from '#src/components/input.js';
import ItemPreview from '#src/components/item-preview.js';
import ItemRarity from '#src/components/item-rarity.js';
import UserAvatar from '#src/components/user-avatar.js';

export default ({ player, onEquip, busy }) => {
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const categories = {
    hat: 'Hats',
    avatarEffect: 'Frames',
    badge: 'Badges',
    theme: 'Courts'
  };
  const items = player.items;
  const equipped = items.filter(entry => entry.isEquipped);
  const term = search.trim().toLowerCase();
  const visible = items
    .filter(
      ({ item }) =>
        (!category || item.type === category) &&
        [item.name, item.rarity].some(value =>
          value.toLowerCase().includes(term)
        )
    )
    .sort((a, b) => a.item.name.localeCompare(b.item.name));

  return (
    <div className='locker'>
      <div className='locker-heading'>
        <h1>Inventory</h1>
        <a className='primary' href='/store'>
          <StoreIcon className='w-5 h-5' /> Visit store
        </a>
      </div>
      <section className='locker-preview' aria-label='Equipped gear'>
        <div className='locker-backdrop' aria-hidden='true'>
          <div className='court-scene' />
        </div>
        <UserAvatar
          showItems
          resetShadow
          player={player}
          className='locker-avatar'
          textClassName='text-2xl'
        />
        <div className='locker-player'>
          <div className='eyebrow' aria-live='polite'>
            {items.length} owned · {equipped.length} equipped
          </div>
          <h2 className='display truncate'>{player.name}</h2>
          {!!items.length && !equipped.length && (
            <p>Select gear below to equip it.</p>
          )}
        </div>
        {!!equipped.length && (
          <div className='locker-equipped'>
            {equipped.map(({ item }) => (
              <button
                key={item.id}
                aria-label={`Unequip ${item.name}`}
                disabled={busy}
                onclick={() => onEquip(item)}
              >
                <span className='truncate'>{item.name}</span>
                <span aria-hidden='true'>×</span>
              </button>
            ))}
          </div>
        )}
      </section>
      {items.length ? (
        <>
          <div className='locker-tools'>
            <div
              className='locker-categories'
              role='group'
              aria-label='Gear category'
            >
              {Object.entries({ '': 'All', ...categories }).map(
                ([type, label]) =>
                  (!type || items.some(({ item }) => item.type === type)) && (
                    <button
                      key={label}
                      aria-pressed={String(category === type)}
                      onclick={() => setCategory(type)}
                    >
                      {label}
                    </button>
                  )
              )}
            </div>
            {items.length > 8 && (
              <Input
                type='search'
                aria-label='Search inventory'
                placeholder='Search gear'
                value={search}
                oninput={event => setSearch(event.target.value)}
              />
            )}
          </div>
          {visible.length ? (
            <div className='item-grid' aria-busy={String(busy)}>
              {visible.map(({ item, isEquipped }) => (
                <button
                  key={item.id}
                  className='item-card'
                  aria-pressed={String(isEquipped)}
                  aria-label={`${isEquipped ? 'Unequip' : 'Equip'} ${item.name}, ${item.rarity}`}
                  disabled={busy}
                  onclick={() => onEquip(item)}
                >
                  <ItemPreview item={item} />
                  <strong>{item.name}</strong>
                  <ItemRarity item={item} />
                  <span>
                    {isEquipped ? (
                      <CircleCheckIcon className='h-4 w-4' />
                    ) : (
                      <PlusIcon className='h-4 w-4' />
                    )}
                    {isEquipped ? 'Equipped' : 'Equip'}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className='locker-empty panel'>
              <h3>No matching gear</h3>
              <button
                className='secondary'
                onclick={() => {
                  setSearch('');
                  setCategory('');
                }}
              >
                Clear filters
              </button>
            </div>
          )}
        </>
      ) : (
        <div className='locker-empty panel'>
          <h3>Your locker is empty</h3>
          <p className='muted'>
            Pick up a hat, frame, badge, or court in the store.
          </p>
          <a className='secondary' href='/store'>
            Browse gear →
          </a>
        </div>
      )}
    </div>
  );
};
