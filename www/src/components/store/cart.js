import ItemPreview from '#src/components/item-preview.js';
import Price from '#src/components/store/price.js';
import formatNumber from '#src/functions/format-number.js';

export default ({ items, remove, remaining, busy }) => (
  <div className='store-cart'>
    <h3>Your cart</h3>
    {items.map(item => (
      <div className='store-cart-row' key={item.id}>
        <ItemPreview item={item} />
        <strong>{item.name}</strong>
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
