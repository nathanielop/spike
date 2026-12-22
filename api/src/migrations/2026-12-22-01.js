import createId from '#src/functions/create-id.js';

const collection = [
  [
    'Rally Visor',
    'hat',
    950,
    'A sun visor with a double racing stripe.',
    { src: 'rally-visor.svg' }
  ],
  [
    'High Tide',
    'hat',
    2400,
    'A wave-stitched bucket hat for beach games.',
    { src: 'high-tide.svg' }
  ],
  [
    'Match Point',
    'hat',
    4800,
    'A three-point crown set with a court-green gem.',
    { src: 'match-point.svg' }
  ],
  [
    'Night Shift',
    'avatarEffect',
    1800,
    'A cool blue glow with a violet inner rim.',
    {
      border: '4px solid #6584ff',
      boxShadow: 'inset 0 0 0 3px #bd95ff, 0 0 14px #6584ff99'
    }
  ],
  [
    'Baseline',
    'avatarEffect',
    750,
    'A double stripe in fresh court green.',
    { border: '6px double #04976e' }
  ],
  [
    'Solar Flare',
    'avatarEffect',
    3200,
    'A bright tangerine edge and golden halo.',
    {
      border: '4px solid #ff661b',
      boxShadow: 'inset 0 0 0 3px #ffd150, 0 0 12px #ff9948'
    }
  ],
  [
    'Hot Serve',
    'badge',
    350,
    'Bring the heat to your next serve.',
    { children: '🌶️' }
  ],
  [
    'Early Bird',
    'badge',
    450,
    'For the first player on the court.',
    { children: '🌅' }
  ],
  [
    'Lob Star',
    'badge',
    600,
    'A little flair for a perfectly placed lob.',
    { children: '🦞' }
  ]
];

export default {
  up: async tx => {
    for (const [name, type, price, description, attributes] of collection) {
      if (await tx('items').where({ name }).first()) continue;
      await tx('items').insert({
        id: createId(),
        name,
        type,
        price,
        description,
        attributes,
        isForSale: true,
        createdAt: new Date()
      });
    }
  }
};
