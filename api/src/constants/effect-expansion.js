export default [
  [
    'Mint Fizz',
    'fizz',
    'common',
    550,
    'Mint bubbles rise past the edges of your portrait.'
  ],
  [
    'Slipstream',
    'slipstream',
    'common',
    700,
    'Blue and white speed lines race past your frame.'
  ],
  [
    'Petal Dance',
    'petals',
    'uncommon',
    900,
    'Soft pink petals tumble on a spring breeze.'
  ],
  [
    'Pixel Pop',
    'pixels',
    'uncommon',
    1000,
    'Tiny arcade sparks blink in lime, magenta and cyan.'
  ],
  [
    'Thunderclap',
    'voltage',
    'rare',
    1400,
    'Forks of blue lightning leap between the corners of your frame.'
  ],
  [
    'Ice Garden',
    'glacier',
    'rare',
    1500,
    'Faceted ice crystals sparkle in a drift of frost.'
  ],
  [
    'Northern Lights',
    'aurora',
    'epic',
    2000,
    'Curtains of emerald and violet light billow behind your photo.'
  ],
  [
    'Meteor Shower',
    'meteors',
    'epic',
    2200,
    'Three shooting stars streak past in a shower of golden sparks.'
  ],
  [
    'Sunburst',
    'sunburst',
    'legendary',
    3200,
    'A golden sun spins slowly behind a crown of radiant spears.'
  ],
  [
    'Midnight Bloom',
    'bloom',
    'legendary',
    3500,
    'An amethyst flower unfurls beneath a floating diamond.'
  ]
].map(([name, effect, rarity, price, description]) => ({
  name,
  type: 'effect',
  attributes: { effect },
  rarity,
  limitedTo: rarity === 'legendary' ? 3 : null,
  price,
  description
}));
