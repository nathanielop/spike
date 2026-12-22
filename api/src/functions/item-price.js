import itemRarities from '#src/constants/item-rarities.js';

export default ({ rarity = 'common', price, discountedPrice }, field) => {
  const value = field === 'price' ? price : discountedPrice;
  return value == null
    ? null
    : Math.round((value * itemRarities[rarity]) / 100);
};
