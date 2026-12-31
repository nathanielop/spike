import { useState } from 'endr';

import Input from '#src/components/input.js';
import ItemPreview from '#src/components/item-preview.js';
import ItemRarity from '#src/components/item-rarity.js';
import Notice from '#src/components/notice.js';
import Price from '#src/components/store/price.js';
import categories from '#src/constants/gear-categories.js';
import pave from '#src/constants/pave.js';
import titleize from '#src/functions/titleize.js';
import useAsync from '#src/hooks/use-async.js';

export default ({ initial, rarities, onSave }) => {
  const [item, setItem] = useState(initial);
  const [entries, setEntries] = useState(Object.entries(initial.attributes));
  const attributes = Object.fromEntries(entries);
  const { percent } = rarities.find(tier => tier.name === item.rarity);
  const isLegendary = item.rarity === 'legendary';
  const update = change => setItem({ ...item, ...change });
  const { execute, error, isLoading } = useAsync(async () => {
    if (!item.name.trim()) throw new Error('Enter an item name.');
    if (
      Object.keys(attributes).length !== entries.length ||
      entries.some(([key]) => !key.trim())
    ) {
      throw new Error('Give each attribute a unique, nonempty name.');
    }
    const {
      id,
      name,
      type,
      rarity,
      basePrice: price,
      baseDiscountedPrice: discountedPrice,
      isForSale,
      limitedTo,
      description
    } = item;
    await pave.execute({
      query: {
        [id ? 'updateItem' : 'createItem']: {
          $: {
            ...(id && { id }),
            attributes,
            name,
            type,
            rarity,
            price,
            discountedPrice,
            isForSale,
            limitedTo,
            description
          }
        }
      }
    });
    await onSave();
  });
  return (
    <form
      className='store-feature'
      onsubmit={e => {
        e.preventDefault();
        execute();
      }}
    >
      <div className='store-preview'>
        <ItemPreview item={{ ...item, attributes }} />
      </div>
      <fieldset className='store-editor' disabled={isLoading}>
        <h3>{item.id ? 'Edit item' : 'Create item'}</h3>
        <label>
          Name
          <Input
            value={item.name}
            required
            oninput={e => update({ name: e.target.value })}
          />
        </label>
        <label>
          Description
          <Input
            value={item.description ?? ''}
            oninput={e => update({ description: e.target.value || null })}
          />
        </label>
        <div className='grid grid-cols-2 gap-3'>
          <label>
            Type
            <select
              className='field'
              onchange={e => {
                const type = e.target.value;
                if (type === 'effect') setEntries([['effect', 'fire']]);
                else if (item.type === 'effect') setEntries([]);
                update({ type });
              }}
            >
              {Object.keys(categories).map(type => (
                <option key={type} value={type} selected={type === item.type}>
                  {titleize(type)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Rarity
            <select
              className='field'
              onchange={e => update({ rarity: e.target.value })}
            >
              {rarities.map(({ name, percent }) => (
                <option key={name} value={name} selected={name === item.rarity}>
                  {titleize(name)} · {percent / 100}×
                </option>
              ))}
            </select>
          </label>
          {Object.entries({
            basePrice: 'Base price',
            baseDiscountedPrice: 'Base sale price',
            limitedTo: isLegendary ? 'Quantity limit (1–3)' : 'Quantity limit'
          }).map(([key, label]) => (
            <label key={key}>
              {label}
              <Input
                type='number'
                min={key === 'limitedTo' ? 1 : 0}
                value={item[key] ?? ''}
                max={key === 'limitedTo' && isLegendary ? 3 : undefined}
                required={
                  key === 'basePrice' || (key === 'limitedTo' && isLegendary)
                }
                oninput={e =>
                  update({
                    [key]: e.target.value === '' ? null : Number(e.target.value)
                  })
                }
              />
            </label>
          ))}
          <div className='flex flex-col justify-center gap-1'>
            <ItemRarity item={item} />
            <Price
              item={{
                rarity: item.rarity,
                price: Math.round((item.basePrice * percent) / 100),
                discountedPrice:
                  item.baseDiscountedPrice == null
                    ? null
                    : Math.round((item.baseDiscountedPrice * percent) / 100)
              }}
            />
          </div>
        </div>
        <label>
          <input
            type='checkbox'
            checked={item.isForSale}
            onchange={e => update({ isForSale: e.target.checked })}
          />
          For sale
        </label>
        {item.type === 'effect' ? (
          <label>
            Effect
            <select
              className='field'
              onchange={e => setEntries([['effect', e.target.value]])}
            >
              {Object.entries({
                fire: 'Fire',
                gravity: 'Gravity Warp',
                stardust: 'Stardust',
                ripple: 'Ripple'
              }).map(([value, label]) => (
                <option
                  key={value}
                  value={value}
                  selected={attributes.effect === value}
                >
                  {label}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <>
            <div className='flex items-center justify-between'>
              <strong>Attributes</strong>
              <button
                type='button'
                onclick={() => setEntries([...entries, ['', '']])}
              >
                + Add attribute
              </button>
            </div>
            {entries.map((pair, i) => (
              <div className='flex gap-2' key={i}>
                {pair.map((value, j) => (
                  <Input
                    key={j}
                    placeholder={j ? 'Value' : 'Key'}
                    aria-label={j ? 'Value' : 'Key'}
                    value={value}
                    required={!j}
                    oninput={e => {
                      const next = [...entries];
                      next[i] = [...pair];
                      next[i][j] = e.target.value;
                      setEntries(next);
                    }}
                  />
                ))}
                <button
                  type='button'
                  onclick={() =>
                    setEntries(entries.filter((_, index) => index !== i))
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </>
        )}
        {error && <Notice>{error}</Notice>}
        <button className='primary' type='submit'>
          {isLoading ? 'Saving…' : item.id ? 'Save changes' : 'Create item'}
        </button>
      </fieldset>
    </form>
  );
};
