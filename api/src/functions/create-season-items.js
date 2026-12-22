import createId from '#src/functions/create-id.js';
import rankStoreRelease from '#src/functions/rank-store-release.js';

export default async ({ tx, season, createdAt }) => {
  const themes = [
    ['Breakwater', '🌊', 198],
    ['Afterburn', '☄️', 16],
    ['Moonrise', '🌙', 255],
    ['Wild Card', '🃏', 335],
    ['Canopy', '🌴', 155],
    ['Golden Hour', '🌞', 42],
    ['Deep Freeze', '❄️', 220],
    ['Overdrive', '🏁', 88]
  ];
  const [theme, badge, baseHue] = themes[(season - 1) % themes.length];
  const hue = baseHue + 17 * Math.floor((season - 1) / themes.length);
  const color = `hsl(${hue} 90% 55%)`;
  const accent = `hsl(${hue + 50} 95% 70%)`;
  const items = [
    {
      name: `${theme} Badge`,
      type: 'badge',
      attributes: { children: badge },
      price: 400
    },
    {
      name: `${theme} Split`,
      type: 'avatarEffect',
      attributes: {
        border: `4px solid ${color}`,
        borderTopColor: accent,
        borderRightColor: accent
      },
      price: 1_200
    },
    {
      name: `${theme} Halo`,
      type: 'avatarEffect',
      attributes: {
        border: `3px solid ${accent}`,
        boxShadow: `inset 0 0 0 3px ${color}, 0 0 12px ${color}`
      },
      price: 2_500
    }
  ];

  await tx('items').insert(
    rankStoreRelease(
      items.map(item => ({
        ...item,
        id: createId(),
        name: `Season ${season} · ${item.name}`,
        isForSale: true,
        createdAt
      }))
    )
  );
};
