import UserAvatar from '#src/components/user-avatar.js';

export default ({ profile }) => (
  <div className='min-w-0 max-w-full'>
    <UserAvatar
      player={profile}
      showItems
      resetShadow
      className='fighter mx-auto'
      textClassName='text-3xl'
    />
    <div className='mt-3 font-bold truncate'>{profile.name}</div>
  </div>
);
