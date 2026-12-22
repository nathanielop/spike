import ItemPreview from '#src/components/item-preview.js';
import UserAvatar from '#src/components/user-avatar.js';

export default ({ player, onEquip, openStore, busy }) => (
  <div className='space-y-5'>
    <h1>Inventory</h1>
    <div className='panel flex items-center gap-5 p-6 flex-wrap'>
      <UserAvatar
        player={player}
        showItems
        resetShadow
        className='w-16 h-16 mr-3'
      />
      <div className='grow'>
        <h2 className='font-bold text-xl'>Your gear</h2>
        <p className='muted'>
          Equip one item per category. Select it again to take it off.
        </p>
      </div>
      <button className='primary' onclick={openStore}>
        Visit store →
      </button>
    </div>
    {player.items.length ? (
      <div className='item-grid'>
        {player.items.map(({ item, isEquipped }) => (
          <button
            key={item.id}
            className='item-card'
            aria-pressed={isEquipped ? 'true' : 'false'}
            disabled={busy}
            onclick={() => onEquip(item)}
          >
            <ItemPreview item={item} />
            <strong>{item.name}</strong>
            <span>{isEquipped ? '✓ Equipped' : 'Equip'}</span>
          </button>
        ))}
      </div>
    ) : (
      <p className='muted text-center py-8'>
        Your gear will appear here after your first purchase.
      </p>
    )}
  </div>
);
