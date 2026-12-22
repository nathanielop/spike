import UserAvatar from '#src/components/user-avatar.js';
import equippedCourt from '#src/functions/equipped-court.js';

export default ({ player, items, caption }) => {
  const outfit = new Map((player.items ?? []).filter(p => p.isEquipped).map(({ item }) => [item.type, item]));
  for (const item of items) outfit.set(item.type, item);
  const preview = { ...player, items: [...outfit.values()].map(item => ({ item, isEquipped: true })) };
  return (
    <div className='store-preview fitting' data-court={equippedCourt(preview) ?? 'club'}>
      <div className='court-scene' />
      <UserAvatar player={preview} showItems resetShadow className='fitting-avatar' textClassName='text-4xl' />
      <small>{caption}</small>
    </div>
  );
};
