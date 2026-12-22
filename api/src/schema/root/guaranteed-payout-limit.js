import guaranteedPayoutLimit from '#src/constants/guaranteed-payout-limit.js';

// The cap on house-funded bet profit, exposed so the betting UI can show an
// accurate guaranteed-minimum payout.
export default {
  type: 'integer',
  resolve: () => guaranteedPayoutLimit
};
