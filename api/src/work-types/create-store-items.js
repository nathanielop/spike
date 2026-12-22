import createId from '#src/functions/create-id.js';

const runEvery = 1000 * 60 * 60 * 24 * 7; // Once per week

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

const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const randPrice = (min, max) =>
  Math.round((min + Math.random() * (max - min)) / 50) * 50;

const fn = async ({ load }) => {
  const existingItems = await load.tx.select('name').from('items');
  const existingNames = new Set(existingItems.map(i => i.name));

  const newItems = [];

  // Try to generate a badge
  const badgeIndex = Math.floor(Math.random() * badgePool.length);
  const badgeName = `${badgeNames[badgeIndex]} Badge`;
  if (!existingNames.has(badgeName)) {
    newItems.push({
      id: createId(),
      attributes: badgePool[badgeIndex],
      isForSale: true,
      name: badgeName,
      price: randPrice(3_000, 8_000),
      type: 'badge',
      createdAt: new Date()
    });
  }

  // Try to generate an avatar effect
  const effectIndex = Math.floor(Math.random() * avatarEffectPool.length);
  const effectName = `${effectNames[effectIndex]} Border`;
  if (!existingNames.has(effectName)) {
    newItems.push({
      id: createId(),
      attributes: avatarEffectPool[effectIndex],
      isForSale: true,
      name: effectName,
      price: randPrice(8_000, 15_000),
      type: 'avatarEffect',
      createdAt: new Date()
    });
  }

  if (newItems.length > 0) {
    await load.tx.insert(newItems).into('items');
  }
};

export default Object.assign(fn, { runEvery });
