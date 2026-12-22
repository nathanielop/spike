import ItemRarity from '#src/components/item-rarity.js';
import ItemCard from '#src/components/store/item-card.js';
import Price from '#src/components/store/price.js';
import TryOn from '#src/components/store/try-on.js';
import formatNumber from '#src/functions/format-number.js';
import titleize from '#src/functions/titleize.js';

export default ({
  item,
  player,
  items,
  cart,
  owned,
  onSelect,
  onToggle,
  onEdit
}) => {
  const similar = items
    .filter(
      other =>
        other.isForSale && other.id !== item.id && item.type === other.type
    )
    .slice(0, 4);
  const cost = item.discountedPrice ?? item.price;
  const inCart = cart.includes(item);
  const isOwned = owned.has(item.id);
  const unavailable = isOwned || !item.isForSale || cost > player.credits;
  return (
    <>
      <div className='store-feature'>
        <TryOn
          player={player}
          items={[...cart, item]}
          caption={
            cart.some(other => other.type !== item.type)
              ? 'With your cart'
              : 'On your profile'
          }
        />
        <div className='store-info'>
          <div className='flex gap-3 items-center flex-wrap'>
            <ItemRarity item={item} />
            <small>
              {item.type === 'avatarEffect'
                ? 'Frame'
                : item.type === 'theme'
                  ? 'Court'
                  : titleize(item.type)}
              {item.limitedTo != null &&
                ` · Limited to ${formatNumber(item.limitedTo)}`}
            </small>
          </div>
          <h3>{item.name}</h3>
          {item.description && <p className='muted'>{item.description}</p>}
          {item.attributes.court && (
            <p className='muted'>
              Shows on your profile and can appear on your team’s side of the
              court.
            </p>
          )}
          <div className='flex items-center flex-wrap gap-3'>
            <Price item={item} />
            {cost < item.price && (
              <span className='muted'>
                Save {formatNumber(item.price - cost)} cr
              </span>
            )}
          </div>
          <button
            className={inCart ? 'secondary' : 'primary'}
            disabled={!inCart && unavailable}
            onclick={() => onToggle(item)}
          >
            {inCart
              ? 'Remove from cart'
              : isOwned
                ? 'Already owned'
                : !item.isForSale
                  ? 'Off sale'
                  : cost > player.credits
                    ? 'Not enough credits'
                    : 'Add to cart'}
          </button>
          {onEdit && (
            <div className='flex gap-2'>
              <button className='secondary' onclick={() => onEdit(item)}>
                Edit
              </button>
              <button
                className='secondary'
                onclick={() =>
                  onEdit({ ...item, id: undefined, name: `${item.name} copy` })
                }
              >
                Clone
              </button>
            </div>
          )}
        </div>
      </div>
      {!!similar.length && (
        <>
          <h3 className='mt-6 mb-3 font-bold'>Similar gear</h3>
          <div className='item-grid'>
            {similar.map(other => (
              <ItemCard
                key={other.id}
                item={other}
                isOwned={owned.has(other.id)}
                inCart={cart.includes(other)}
                onSelect={onSelect}
              />
            ))}
          </div>
        </>
      )}
    </>
  );
};
