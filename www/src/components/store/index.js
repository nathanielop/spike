import { useEffect, useRef, useState } from 'endr';

import ClubHeader from '#src/components/club-header.js';
import ArrowLeftIcon from '#src/components/icons/arrow-left.js';
import BackpackIcon from '#src/components/icons/backpack.js';
import LoadingArea from '#src/components/loading-area.js';
import Notice from '#src/components/notice.js';
import Cart from '#src/components/store/cart.js';
import Catalog from '#src/components/store/catalog.js';
import ItemDetail from '#src/components/store/item-detail.js';
import ItemEditor from '#src/components/store/item-editor.js';
import history from '#src/constants/history.js';
import notificationsApi from '#src/constants/notifications.js';
import pave from '#src/constants/pave.js';
import formatNumber from '#src/functions/format-number.js';
import useAsync from '#src/hooks/use-async.js';
import usePave from '#src/hooks/use-pave.js';
import useRootContext from '#src/hooks/use-root-context.js';

export default () => {
  const {
    player: { id, isSuperAdmin }
  } = useRootContext();
  const [cartIds, setCartIds] = useState([]);
  const [view, setView] = useState();
  const catalogScroll = useRef(0);
  const {
    data,
    error,
    isLoading,
    execute: reload
  } = usePave({
    query: {
      player: {
        $: { id },
        id: {},
        name: {},
        credits: {},
        avatarUrl: { $: { size: 200 } },
        items: {
          item: { id: {}, type: {}, attributes: {} },
          isEquipped: {}
        }
      },
      itemRarities: { name: {}, percent: {} },
      items: {
        ...(isSuperAdmin && { basePrice: {}, baseDiscountedPrice: {} }),
        attributes: {},
        createdAt: {},
        description: {},
        discountedPrice: {},
        id: {},
        isForSale: {},
        limitedTo: {},
        name: {},
        price: {},
        rarity: {},
        type: {}
      }
    }
  });

  const player = data?.player;
  const items = data?.items ?? [];
  const owned = new Set(player?.items.map(({ item }) => item.id));
  const cart = cartIds
    .map(id => items.find(item => item.id === id && item.isForSale))
    .filter(Boolean);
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
    history.push('/profile/inventory');
    notificationsApi.add({
      type: 'success',
      children: 'Purchase complete. Equip your gear in Inventory.'
    });
  });

  const open = next => {
    if (!view) catalogScroll.current = globalThis.scrollY;
    setView(next);
  };
  const browse = () => setView();
  const select = item => open({ item });
  const edit = editing => open({ editing });
  const reviewing = view?.reviewing;

  useEffect(() => {
    globalThis.scrollTo(0, view ? 0 : catalogScroll.current);
  }, [view]);

  const toggleItem = item => {
    const next = cartIds.includes(item.id)
      ? cartIds.filter(id => id !== item.id)
      : [...cartIds, item.id];
    setCartIds(next);
    if (!reviewing || cart.length === 1) browse();
  };

  return (
    <div className='store-page'>
      <ClubHeader credits={player?.credits} />
      <main className='wrap'>
        <header className='store-heading'>
          <h1 className='display'>Club store</h1>
          {isSuperAdmin && !view && data && (
            <button
              className='store-create'
              onclick={() =>
                edit({
                  name: '',
                  type: 'badge',
                  basePrice: 0,
                  rarity: 'common',
                  isForSale: true,
                  attributes: {}
                })
              }
            >
              + Create item
            </button>
          )}
          <a className='secondary' href='/profile/inventory'>
            <BackpackIcon className='w-5 h-5' /> Inventory
          </a>
        </header>
        {error && <Notice>{error}</Notice>}
        {isLoading && <LoadingArea />}
        {data && (
          <Catalog
            hidden={!!view}
            rarities={data.itemRarities}
            items={items}
            player={player}
            onAdd={additions => {
              const ids = additions.map(item => item.id);
              setCartIds([...new Set([...cartIds, ...ids])]);
              open({ reviewing: true });
            }}
            cart={cart}
            owned={owned}
            onSelect={select}
          />
        )}
        {view && (
          <>
            <button disabled={busy} className='store-back' onclick={browse}>
              <ArrowLeftIcon className='w-4 h-4' /> Back to store
            </button>
            {reviewing ? (
              <Cart
                items={cart}
                player={player}
                remove={toggleItem}
                remaining={player.credits - total}
                busy={busy}
              />
            ) : view.editing ? (
              <ItemEditor
                initial={view.editing}
                rarities={data.itemRarities}
                onSave={async () => {
                  await reload();
                  browse();
                }}
              />
            ) : (
              <ItemDetail
                item={view.item}
                player={player}
                items={items}
                cart={cart}
                owned={owned}
                onSelect={select}
                onToggle={toggleItem}
                onEdit={isSuperAdmin ? edit : null}
              />
            )}
          </>
        )}
      </main>
      {!!cart.length && !view?.editing && (
        <footer className='store-footer'>
          <div className='wrap'>
            {reviewing && purchaseError && (
              <p role='alert' className='text-red-700 w-full'>
                {purchaseError.message}
              </p>
            )}
            <span aria-live='polite'>
              Cart ({cart.length}) <strong>{formatNumber(total)} cr</strong>
            </span>
            <button
              className='primary'
              disabled={busy || (reviewing && total > player.credits)}
              onclick={() =>
                reviewing ? purchase() : open({ reviewing: true })
              }
            >
              {busy ? 'Purchasing…' : reviewing ? 'Purchase' : 'View cart'}
            </button>
          </div>
        </footer>
      )}
    </div>
  );
};
