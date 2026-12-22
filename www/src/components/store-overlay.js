import { useEffect, useRef, useState } from 'endr';

import ArrowLeftIcon from '#src/components/icons/arrow-left.js';
import StoreIcon from '#src/components/icons/store.js';
import LoadingArea from '#src/components/loading-area.js';
import Notice from '#src/components/notice.js';
import Cart from '#src/components/store/cart.js';
import Catalog from '#src/components/store/catalog.js';
import ItemDetail from '#src/components/store/item-detail.js';
import ItemEditor from '#src/components/store/item-editor.js';
import notificationsApi from '#src/constants/notifications.js';
import pave from '#src/constants/pave.js';
import formatNumber from '#src/functions/format-number.js';
import useAsync from '#src/hooks/use-async.js';
import usePave from '#src/hooks/use-pave.js';
import useRootContext from '#src/hooks/use-root-context.js';

export default ({ player, onClose, onPurchase }) => {
  const {
    player: { isSuperAdmin }
  } = useRootContext();
  const dialog = useRef();
  const [cartIds, setCartIds] = useState([]);
  const [viewingItem, setViewingItem] = useState();
  const [editing, setEditing] = useState();
  const [reviewing, setReviewing] = useState(false);
  const {
    data,
    error,
    isLoading,
    execute: reload
  } = usePave({
    query: {
      items: {
        attributes: {},
        createdAt: {},
        description: {},
        discountedPrice: {},
        id: {},
        isForSale: {},
        limitedTo: {},
        name: {},
        price: {},
        type: {}
      }
    }
  });

  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);

  const items = data?.items ?? [];
  const owned = new Set(player.items?.map(({ item }) => item.id));
  const cart = cartIds.map(id => items.find(item => item.id === id && item.isForSale)).filter(Boolean);
  const total = cart.reduce(
    (sum, item) => sum + (item.discountedPrice ?? item.price),
    0
  );
  const {
    execute: purchase,
    error: purchaseError,
    isLoading: busy
  } = useAsync(async () => {
    await pave.execute({
      query: {
        purchaseCart: {
          $: { itemIds: cart.map(item => item.id), expectedTotal: total }
        }
      }
    });
    await onPurchase();
    onClose();
    notificationsApi.add({
      type: 'success',
      children: 'Purchase complete. Equip your gear in Inventory.'
    });
  });

  const browse = () => {
    setEditing();
    setViewingItem();
    setReviewing(false);
  };

  const toggleItem = item => {
    const next = cartIds.includes(item.id)
      ? cartIds.filter(id => id !== item.id)
      : [...cartIds, item.id];
    setCartIds(next);
    if (!reviewing || cart.length === 1) browse();
  };

  const inCatalog = !editing && !viewingItem && !reviewing;

  return (
    <dialog
      ref={dialog}
      className='store-modal'
      aria-labelledby='store-title'
      oncancel={e => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onclick={e => {
        if (e.target === dialog.current && !busy) onClose();
      }}
    >
      <div className='store-shell'>
        <header className='store-header'>
          <StoreIcon className='w-6 h-6' />
          <h2 id='store-title' className='display'>
            Club store
          </h2>
          <span>{formatNumber(player.credits)} cr</span>
          <button aria-label='Close store' disabled={busy} onclick={onClose}>
            ×
          </button>
        </header>
        {!inCatalog && (
          <button disabled={busy} className='store-back' onclick={browse}>
            <ArrowLeftIcon className='w-4 h-4' /> Back to store
          </button>
        )}
        <div hidden={!inCatalog} className='store-body'>
          {error && <Notice>{error}</Notice>}
          {isLoading && <LoadingArea />}
          {data && (
            <Catalog
              items={items}
              player={player}
              onAdd={additions => {
                setCartIds([...new Set([...cartIds, ...additions.map(item => item.id)])]);
                setReviewing(true);
              }}
              credits={player.credits}
              cart={cart}
              owned={owned}
              onSelect={setViewingItem}
            />
          )}
        </div>
        {!inCatalog && (
          <div
            className='store-body'
            key={reviewing ? 'cart' : editing ? 'editor' : viewingItem.id}
          >
            {reviewing ? (
              <Cart
                items={cart}
                player={player}
                remove={toggleItem}
                remaining={player.credits - total}
                busy={busy}
              />
            ) : editing ? (
              <ItemEditor
                initial={editing}
                onSave={async () => {
                  await reload();
                  browse();
                }}
              />
            ) : (
              <ItemDetail
                item={viewingItem}
                player={player}
                items={items}
                cart={cart}
                owned={owned}
                onSelect={setViewingItem}
                onToggle={toggleItem}
                onEdit={isSuperAdmin ? setEditing : null}
              />
            )}
          </div>
        )}
        {!editing && (
          <footer className='store-footer'>
            {reviewing && purchaseError && (
              <p role='alert' className='text-red-700 w-full'>
                {purchaseError.message}
              </p>
            )}
            {isSuperAdmin && inCatalog && (
              <button
                className='store-create'
                onclick={() =>
                  setEditing({
                    name: '',
                    type: 'badge',
                    price: 0,
                    isForSale: true,
                    attributes: {}
                  })
                }
              >
                + Create item
              </button>
            )}
            <span aria-live='polite'>
              Cart ({cart.length}) <strong>{formatNumber(total)} cr</strong>
            </span>
            <button
              className='primary'
              disabled={
                busy || !cart.length || (reviewing && total > player.credits)
              }
              onclick={() => (reviewing ? purchase() : setReviewing(true))}
            >
              {busy ? 'Purchasing…' : reviewing ? 'Purchase' : 'View cart'}
            </button>
          </footer>
        )}
      </div>
    </dialog>
  );
};
