import UserIcon from '#src/components/icons/user.js';

export default ({ item }) => (
  <div className='item-art'>
    {item.type === 'avatarEffect' ? (
      <div className='frame' style={item.attributes}>
        <UserIcon className='w-1/2 h-1/2' />
      </div>
    ) : item.type === 'hat' ? (
      <img loading='lazy' alt='' src={`/store/${item.attributes.src}`} />
    ) : (
      <span>{item.attributes.children || item.name}</span>
    )}
  </div>
);
