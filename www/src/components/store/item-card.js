import ItemPreview from '#src/components/item-preview.js';
import Price from '#src/components/store/price.js';

export default ({ item, isOwned, inCart, onSelect }) => {
  const status = isOwned
    ? 'Owned'
    : inCart
      ? 'In cart'
      : !item.isForSale
        ? 'Off sale'
        : item.limitedTo != null
          ? 'Limited'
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
      <Price item={item} />
    </button>
  );
};
