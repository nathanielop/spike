export default ({
  kind,
  strike,
  shortStrike,
  wingWidth,
  bodyRadius,
  isShort
}) => {
  if (wingWidth != null) {
    const sign = isShort ? -1 : 1;
    return [
      { strike: strike - bodyRadius - wingWidth, side: 'put', sign: -sign },
      { strike: strike - bodyRadius, side: 'put', sign },
      { strike: strike + bodyRadius, side: 'call', sign },
      { strike: strike + bodyRadius + wingWidth, side: 'call', sign: -sign }
    ];
  }
  const side = kind.startsWith('call') ? 'call' : 'put';
  const legs = [{ strike, side, sign: 1 }];
  if (shortStrike != null) legs.push({ strike: shortStrike, side, sign: -1 });
  return legs;
};
