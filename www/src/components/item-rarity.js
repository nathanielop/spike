import titleize from '#src/functions/titleize.js';

export default ({ item }) => (
  <em className='item-rarity' data-rarity={item.rarity}>
    {titleize(item.rarity)}
  </em>
);
