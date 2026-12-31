export default [
  [
    'Fire',
    'fire',
    'uncommon',
    950,
    'Amber flames and sparks flare up around your avatar.'
  ],
  [
    'Gravity Warp',
    'gravity',
    'epic',
    1950,
    'Violet rings bend into orbit around your avatar.'
  ],
  [
    'Stardust',
    'stardust',
    'rare',
    1200,
    'A cluster of gold stars twinkles around your avatar.'
  ],
  [
    'Ripple',
    'ripple',
    'common',
    650,
    'Turquoise waves ripple out from your avatar.'
  ]
].map(([name, effect, rarity, price, description]) => ({
  name,
  type: 'effect',
  attributes: { effect },
  rarity,
  price,
  description
}));
