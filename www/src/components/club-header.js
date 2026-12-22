import Brand from '#src/components/brand.js';
import StoreIcon from '#src/components/icons/store.js';
import UserAvatar from '#src/components/user-avatar.js';
import formatNumber from '#src/functions/format-number.js';
import useRootContext from '#src/hooks/use-root-context.js';

export default ({ openStore, credits }) => {
  const { player } = useRootContext();
  return (
    <header className='club-header'>
      <div className='wrap'>
        <a href='/' aria-label='JTSpike home'>
          <Brand />
        </a>
        {player.isAdmin && (
          <a href='/' className='room-link'>
            Match room
          </a>
        )}
        <div className='grow' />
        <a
          className='shop-link'
          href='/profile?shop=1'
          onclick={
            openStore
              ? event => {
                  event.preventDefault();
                  openStore();
                }
              : undefined
          }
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
