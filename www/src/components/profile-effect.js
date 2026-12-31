export default ({ item, framed }) => (
  <div
    className='profile-effect'
    data-effect={item.attributes.effect}
    data-framed={framed ? 'true' : undefined}
    aria-hidden='true'
  >
    {Array.from(
      {
        length:
          { fire: 0, gravity: 3, stardust: 8, ripple: 3 }[
            item.attributes.effect
          ] ?? 0
      },
      (_, i) => (
        <i key={i} />
      )
    )}
  </div>
);
