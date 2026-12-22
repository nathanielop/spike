import ItemPreview from '#src/components/item-preview.js';
import ItemRarity from '#src/components/item-rarity.js';
import Price from '#src/components/store/price.js';

export default ({ item, isOwned, inCart, onSelect }) => {
  const status = isOwned
    ? 'Owned'
    : inCart
      ? 'In cart'
      : !item.isForSale
        ? 'Off sale'
        : item.limitedTo != null
          ? `Limit · ${item.limitedTo}`
          : item.discountedPrice != null && item.discountedPrice < item.price
            ? 'Sale'
            : null;
  return (
    <button
      className='item-card'
      data-type={item.type}
      onclick={() => onSelect(item)}
    >
      <ItemPreview item={item} />
      {status && <small data-state={status}>{status}</small>}
      <strong>{item.name}</strong>
      <div className='item-meta'>
        <ItemRarity item={item} />
        <Price item={item} />
      </div>
    </button>
  );
};
