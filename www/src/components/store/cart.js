import ItemPreview from '#src/components/item-preview.js';
import ItemRarity from '#src/components/item-rarity.js';
import Price from '#src/components/store/price.js';
import TryOn from '#src/components/store/try-on.js';
import formatNumber from '#src/functions/format-number.js';

export default ({ items, player, remove, remaining, busy }) => (
  <div className='store-cart'>
    <h3>Your cart</h3>
    <TryOn
      player={player}
      items={items}
      caption={
        new Set(items.map(item => item.type)).size === items.length
          ? 'Your look'
          : 'Showing the last item in each category'
      }
    />
    {items.map(item => (
      <div className='store-cart-row' key={item.id}>
        <ItemPreview item={item} />
        <div className='grid gap-1'>
          <strong>{item.name}</strong>
          <ItemRarity item={item} />
        </div>
        <Price item={item} />
        <button
          disabled={busy}
          aria-label={`Remove ${item.name}`}
          onclick={() => remove(item)}
        >
          Remove
        </button>
      </div>
    ))}
    <p className={remaining < 0 ? 'text-red-700' : 'muted'}>
      {remaining < 0
        ? `You need ${formatNumber(-remaining)} more credits.`
        : `After purchase, you’ll have ${formatNumber(remaining)} credits left.`}
    </p>
  </div>
);
