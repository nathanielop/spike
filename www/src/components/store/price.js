import formatNumber from '#src/functions/format-number.js';

export default ({ item }) => {
  const cost = item.discountedPrice ?? item.price;
  return (
    <span className='store-price' data-rarity={item.rarity}>
      {cost < item.price && <s>{formatNumber(item.price)}</s>}
      {cost ? `${formatNumber(cost)} cr` : 'Free'}
    </span>
  );
};
