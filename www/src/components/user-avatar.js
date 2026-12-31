import clsx from 'clsx';

import AvatarFrame from '#src/components/avatar-frame.js';
import CrosshairIcon from '#src/components/icons/crosshair.js';
import ProfileEffect from '#src/components/profile-effect.js';

export default ({
  player,
  className,
  resetDisplay,
  resetShadow,
  resetRounding,
  showItems,
  textClassName = 'text-xs',
  ...props
}) => {
  const effect = player.items?.find(
    ({ item, isEquipped }) => isEquipped && item.type === 'effect'
  )?.item;
  const borderItem = player.items?.find(
    ({ item, isEquipped }) => isEquipped && item.type === 'avatarEffect'
  )?.item;
  const badgeItem = player.items?.find(
    ({ item, isEquipped }) => isEquipped && item.type === 'badge'
  )?.item;
  const hatItem = player.items?.find(
    ({ item, isEquipped }) => isEquipped && item.type === 'hat'
  )?.item;
  const hasBounty = player.activeBounties?.length > 0;
  return (
    <div
      key={
        showItems
          ? [effect?.id, borderItem?.id, badgeItem?.id, hatItem?.id].join(':')
          : undefined
      }
      className={clsx(
        'aspect-square',
        !resetDisplay && 'relative',
        !resetShadow && 'shadow-md shadow-slate-600 active:shadow-sm',
        !resetRounding && 'rounded-xl',
        className
      )}
      {...props}
    >
      {showItems && effect && (
        <ProfileEffect item={effect} framed={!!borderItem} />
      )}
      <div className='avatar-initials absolute inset-0 flex items-center justify-center'>
        <div className={clsx('max-w-full truncate', textClassName)}>
          {player.name
            .split(/\s+/)
            .slice(0, 2)
            .map(word => word[0])
            .join('')
            .toUpperCase()}
        </div>
      </div>
      <img
        className={clsx(
          'relative z-10 w-full h-full object-cover',
          !resetRounding && 'rounded-xl'
        )}
        key={player.id}
        src={player.avatarUrl}
        alt=''
      />
      {showItems && borderItem && <AvatarFrame item={borderItem} />}
      {showItems && badgeItem && (
        <div className='avatar-badge'>
          {badgeItem.attributes.src ? (
            <img alt='' src={`/store/${badgeItem.attributes.src}`} />
          ) : (
            badgeItem.attributes.children
          )}
        </div>
      )}
      {showItems && hatItem && (
        <div
          className='absolute w-2/3 -top-1/3 -right-1/3 z-10 rotate-45 aspect-square bg-center bg-no-repeat bg-contain'
          style={{ backgroundImage: `url("/store/${hatItem.attributes.src}")` }}
        />
      )}
      {hasBounty && (
        <div className='absolute p-1 text-xs shadow bg-white z-10 w-[min(40%,2rem)] h-[min(40%,2rem)] flex items-center justify-center -bottom-[min(20%,1rem)] -left-[min(20%,1rem)] rounded-full'>
          <CrosshairIcon className='text-red-500' />
        </div>
      )}
    </div>
  );
};
