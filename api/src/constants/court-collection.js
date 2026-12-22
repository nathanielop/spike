export default [
  ['Neon Overpass', 'neon', 2350, 'Midnight traffic cuts through the downtown skyline.'],
  ['Polar Lights', 'polar', 2850, 'Watch the northern lights rise over a frozen mountain lake.'],
  ['Cinder Cone', 'cinder', 3100, 'A river of lava winds through a volcanic valley.'],
  ['Petal Fall', 'petal', 2250, 'Cherry blossoms drift past a lakeside shrine.'],
  ['Low Orbit', 'orbit', 3450, 'A ringed planet hangs over a lunar court.'],
  ['Point Break', 'surf', 1950, 'A wall of turquoise surf breaks in the morning sun.'],
  ['Golden Canyon', 'mesa', 1500, 'A desert highway winds between sandstone towers.'],
  ['Palm Radio', 'palm', 1800, 'Catch the last light on a palm-lined stretch of coast.']
].map(([name, court, price, description]) => ({
  name, type: 'theme', attributes: { court }, price, description
}));
