import funds from '#src/constants/funds.js';
import createEnumType from '#src/functions/create-enum-type.js';

export default createEnumType(Object.keys(funds));
