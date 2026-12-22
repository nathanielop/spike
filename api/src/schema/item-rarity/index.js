import itemRarities from '#src/constants/item-rarities.js';
import createEnumType from '#src/functions/create-enum-type.js';

export default createEnumType(Object.keys(itemRarities));
