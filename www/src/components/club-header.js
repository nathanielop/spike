import Brand from '#src/components/brand.js';
import DiceIcon from '#src/components/icons/dice.js';
import StoreIcon from '#src/components/icons/store.js';
import RoomLock from '#src/components/room-lock.js';
import UserAvatar from '#src/components/user-avatar.js';
import formatNumber from '#src/functions/format-number.js';
import useRootContext from '#src/hooks/use-root-context.js';

export default ({ credits }) => {
  const { player, canManageMatches, location } = useRootContext();
  return (
    <header className='club-header'>
      <div className='wrap'>
        <a href={canManageMatches ? '/' : '/profile'} aria-label='JTSpike home'>
          <Brand />
        </a>
        {canManageMatches && (
          <a href='/' className='room-link'>
            Match room
          </a>
        )}
        <div className='grow' />
        {canManageMatches && location.pathname === '/' && <RoomLock />}
        <a
          className='casino-link'
          href='/casino'
          aria-current={location.pathname === '/casino' ? 'page' : undefined}
        >
          <DiceIcon className='w-5 h-5' /> Casino
        </a>
        <a
          className='shop-link'
          href='/store'
          aria-current={location.pathname === '/store' ? 'page' : undefined}
        >
          <StoreIcon className='w-5 h-5' /> Store
          <span>{formatNumber(credits ?? player.credits)} cr</span>
        </a>
        <a href='/profile' aria-label='Profile' className='profile-link'>
          <UserAvatar player={player} resetShadow className='w-8 h-8' />
          <span className='truncate'>{player.name}</span>
        </a>
      </div>
    </header>
  );
};
