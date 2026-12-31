import profileEffects from '#src/constants/profile-effects.js';

export default ({ item, framed }) => (
  <div
    className='profile-effect'
    data-effect={item.attributes.effect}
    data-particles={profileEffects[item.attributes.effect]?.particles}
    data-framed={framed ? 'true' : undefined}
    aria-hidden='true'
  >
    {Array.from(
      { length: profileEffects[item.attributes.effect]?.particles ?? 0 },
      (_, i) => (
        <i key={i} />
      )
    )}
  </div>
);
