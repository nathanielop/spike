const badgePool = [
  { children: '⚡' },
  { children: '🔥' },
  { children: '💀' },
  { children: '🌟' },
  { children: '🎯' },
  { children: '🐉' },
  { children: '👻' },
  { children: '🦅' },
  { children: '💎' },
  { children: '🍀' }
];

const avatarEffectPool = [
  { borderColor: 'red', borderStyle: 'solid', borderWidth: 3 },
  { borderColor: 'gold', borderStyle: 'solid', borderWidth: 3 },
  { borderColor: 'cyan', borderStyle: 'dashed', borderWidth: 2 },
  { borderColor: 'magenta', borderStyle: 'double', borderWidth: 4 },
  { borderColor: 'limegreen', borderStyle: 'solid', borderWidth: 3 },
  { borderColor: 'orange', borderStyle: 'solid', borderWidth: 3 },
  { borderColor: 'purple', borderStyle: 'dotted', borderWidth: 3 },
  { borderColor: 'deepskyblue', borderStyle: 'solid', borderWidth: 3 }
];

const badgeNames = [
  'Lightning',
  'Inferno',
  'Skull',
  'Superstar',
  'Bullseye',
  'Dragon',
  'Phantom',
  'Eagle',
  'Diamond',
  'Lucky'
];

const effectNames = [
  'Red Glow',
  'Gold Frame',
  'Cyan Dash',
  'Magenta Double',
  'Lime Surge',
  'Orange Blaze',
  'Purple Dots',
  'Sky Blue'
];

export default [
  ...badgePool.map((attributes, i) => ({
    name: `${badgeNames[i]} Badge`,
    type: 'badge',
    attributes
  })),
  ...avatarEffectPool.map((attributes, i) => ({
    name: `${effectNames[i]} Border`,
    type: 'avatarEffect',
    attributes
  }))
];
