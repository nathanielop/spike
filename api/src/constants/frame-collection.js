export default [
  [
    'Storm Circuit',
    'storm-circuit',
    3200,
    'Twin lightning bolts feed an electric blue circuit.'
  ],
  [
    'Solar Phoenix',
    'solar-phoenix',
    4800,
    'A pair of fiery wings lifts a golden sun.'
  ],
  [
    'Midnight Lotus',
    'midnight-lotus',
    3900,
    'Violet water lilies bloom along a moonlit jade vine.'
  ],
  [
    'Orbit Breaker',
    'orbit-breaker',
    3750,
    'A little ringed planet and its moon sail through a violet star field.'
  ],
  [
    'Arcade Rush',
    'arcade-rush',
    2100,
    'Pixel hearts and an eight-bit visitor light up a neon cabinet.'
  ],
  [
    'Clockwork Crown',
    'clockwork-crown',
    5200,
    'Brass gears turn beneath a crown of blue enamel.'
  ],
  [
    'Koi Current',
    'koi-current',
    3300,
    'Two spotted koi swim through curls of turquoise water.'
  ],
  [
    'Frostbite',
    'frostbite',
    1900,
    'Crystal spires glint as the first snow falls.'
  ],
  [
    'Chromatic Drift',
    'chromatic-drift',
    1450,
    'Three offset color channels flicker out of sync.'
  ],
  [
    'Grand Prix',
    'grand-prix',
    1750,
    'Race stripes speed past a checkered finish line.'
  ],
  [
    'Jewel Vault',
    'jewel-vault',
    2800,
    'Light rolls across emerald facets in a gold setting.'
  ],
  [
    'Total Eclipse',
    'total-eclipse',
    4250,
    'A solar corona burns behind a dark moon.'
  ],
  [
    'Tidal Wave',
    'tidal-wave',
    2250,
    'Blue breakers curl over a band of white foam.'
  ],
  [
    'Cherry Blossom',
    'cherry-blossom',
    2600,
    'A spring breeze scatters pink petals from flowering branches.'
  ],
  [
    'Match Day',
    'match-day',
    950,
    'A lime roundnet ball bounces above a woven net.'
  ],
  [
    'Sugar Twist',
    'sugar-twist',
    1200,
    'Peppermint pinwheels spin on a candy-striped rail.'
  ],
  [
    'Dragon Guard',
    'dragon-guard',
    5400,
    'A horned jade dragon curls around a glowing pearl.'
  ],
  [
    'Vinyl Club',
    'vinyl-club',
    1850,
    'A record spins beside a pulsing equalizer.'
  ],
  [
    'Lava Core',
    'lava-core',
    2350,
    'Cracks in the obsidian reveal a pulsing molten seam.'
  ],
  [
    'High Noon',
    'high-noon',
    2100,
    'A polished sheriff’s star catches the light on a braided rope.'
  ],
  [
    'Blade Dance',
    'blade-dance',
    3600,
    'Steel blades flash beside ruby sword guards.'
  ],
  [
    'Lucky Roll',
    'lucky-roll',
    1950,
    'A pair of ivory dice tumbles across green felt.'
  ],
  [
    'Golden Laurel',
    'golden-laurel',
    3000,
    'A star medal swings between two golden laurel branches.'
  ],
  [
    'Night Flight',
    'night-flight',
    4100,
    'A silver crescent lights the path of a small flock of bats.'
  ]
].map(([name, frame, price, description]) => ({
  name,
  type: 'avatarEffect',
  attributes: { frame },
  description,
  price
}));
