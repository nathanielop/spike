import { randomInt } from 'node:crypto';

import handTotal from '#src/functions/casino/hand-total.js';

export default (action, amount, hand, draw = () => randomInt(52)) => {
  const cards = hand ? [...hand.cards] : [draw(), draw()];
  const dealer = hand ? [...hand.dealer] : [draw(), draw()];
  if (action === 'hit') cards.push(draw());
  const total = handTotal(cards);
  const natural = total === 21 && cards.length === 2;
  const dealerNatural = handTotal(dealer) === 21;
  let payout = null;

  if (natural || dealerNatural) {
    payout = natural && dealerNatural ? amount : natural ? (amount * 5) / 2 : 0;
  } else if (total > 21) {
    payout = 0;
  } else if (total === 21 || action === 'stand') {
    while (handTotal(dealer) < 17) dealer.push(draw());
    const house = handTotal(dealer);
    payout =
      house > 21 || total > house ? amount * 2 : total === house ? amount : 0;
  }

  return { details: { cards, dealer }, payout };
};
