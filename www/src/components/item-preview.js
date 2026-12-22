import AvatarFrame from '#src/components/avatar-frame.js';
import UserIcon from '#src/components/icons/user.js';

export default ({ item }) => (
  <div
    className='item-art'
    data-rarity={item.rarity}
    data-court={item.type === 'theme' ? item.attributes.court : undefined}
    data-kind={item.type}
  >
    {item.type === 'avatarEffect' ? (
      <div className='frame'>
        <UserIcon className='w-1/2 h-1/2' />
        <AvatarFrame item={item} />
      </div>
    ) : item.type === 'theme' && item.attributes.court ? (
      <div className='court-scene' />
    ) : item.attributes.src ? (
      <img loading='lazy' alt='' src={`/store/${item.attributes.src}`} />
    ) : (
      <span>{item.attributes.children || item.name}</span>
    )}
  </div>
);
