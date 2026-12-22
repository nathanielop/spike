import { useState } from 'endr';

import ItemPreview from '#src/components/item-preview.js';
import UserAvatar from '#src/components/user-avatar.js';
import formatNumber from '#src/functions/format-number.js';

const sets = [
  ['neon', 'storm-circuit', 'apex-circuit', 'break-point'],
  ['polar', 'frostbite', 'frostspire-crown', 'polar-plunge'],
  ['cinder', 'solar-phoenix', 'emberhorn', 'coiled-strike'],
  ['petal', 'midnight-lotus', 'midnight-magus', 'night-prowler'],
  ['orbit', 'orbit-breaker', 'moon-rover', 'round-trip'],
  ['surf', 'tidal-wave', 'claw-captain', 'deep-end'],
  ['mesa', 'golden-laurel', 'gilded-wing', 'peak-form'],
  ['palm', 'arcade-rush', 'bass-drop', 'sunset-social']
];

export default ({ items, player, cart, owned, onSelect, onAdd }) => {
  const [index, setIndex] = useState(0);
  const stock = items.filter(item => item.isForSale);
  const kits = sets.map(([court, frame, hat, badge]) => [
    stock.find(i => i.type === 'theme' && i.attributes.court === court),
    stock.find(i => i.type === 'avatarEffect' && i.attributes.frame === frame),
    stock.find(i => i.type === 'hat' && i.attributes.src === `${hat}.svg`),
    stock.find(i => i.type === 'badge' && i.attributes.src === `${badge}.svg`)
  ]).filter(kit => kit.every(Boolean));
  if (!kits.length) return null;
  const current = index % kits.length;
  const kit = kits[current];
  const [theme] = kit;
  const remaining = kit.filter(item => !owned.has(item.id) && !cart.includes(item));
  const cost = remaining.reduce((sum, i) => sum + (i.discountedPrice ?? i.price), 0);
  const preview = { ...player, items: kit.map(item => ({ item, isEquipped: true })) };
  return (
    <section className='kit' data-court={theme.attributes.court} aria-label='Featured sets'>
      <div key={theme.id} className='court-scene' />
      <div className='kit-copy'>
        <div className='kit-counter'>
          {kits.length > 1 && <button aria-label='Previous set' onclick={() => setIndex((current + kits.length - 1) % kits.length)}>‹</button>}
          <span>Set {String(current + 1).padStart(2, '0')} / {String(kits.length).padStart(2, '0')}</span>
          {kits.length > 1 && <button aria-label='Next set' onclick={() => setIndex((current + 1) % kits.length)}>›</button>}
        </div>
        <h3 className='display' aria-live='polite'>{theme.name}</h3>
        <button className='primary' disabled={!remaining.length} onclick={() => onAdd(remaining)}>
          {remaining.length ? `Add ${remaining.length === kit.length ? 'set' : remaining.length === 1 ? '1 item' : remaining.length + ' items'} · ${formatNumber(cost)} cr` : kit.every(i => owned.has(i.id)) ? 'Set owned' : 'Set in cart'}
        </button>
      </div>
      <div className='kit-player' key={theme.attributes.court}>
        <UserAvatar player={preview} showItems resetShadow className='kit-avatar' textClassName='text-4xl' />
      </div>
      <div className='kit-parts'>
        {kit.map(item => (
          <button key={item.id} onclick={() => onSelect(item)} aria-label={`Preview ${item.name}`}>
            <ItemPreview item={item} />
            <span>{item.name}</span>
            <b>{owned.has(item.id) ? 'Owned' : cart.includes(item) ? 'In cart' : formatNumber(item.discountedPrice ?? item.price) + ' cr'}</b>
          </button>
        ))}
      </div>
    </section>
  );
};
