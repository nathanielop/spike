import { useState } from 'endr';

import Input from '#src/components/input.js';
import ItemPreview from '#src/components/item-preview.js';
import Notice from '#src/components/notice.js';
import pave from '#src/constants/pave.js';
import titleize from '#src/functions/titleize.js';
import useAsync from '#src/hooks/use-async.js';

export default ({ initial, onSave }) => {
  const [item, setItem] = useState(initial);
  const [entries, setEntries] = useState(Object.entries(initial.attributes));
  const attributes = Object.fromEntries(entries);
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
      price,
      discountedPrice,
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
              onchange={e => update({ type: e.target.value })}
            >
              {['hat', 'badge', 'avatarEffect', 'theme'].map(type => (
                <option key={type} value={type} selected={type === item.type}>
                  {titleize(type)}
                </option>
              ))}
            </select>
          </label>
          {Object.entries({
            price: 'Price',
            discountedPrice: 'Sale price',
            limitedTo: 'Quantity limit'
          }).map(([key, label]) => (
            <label key={key}>
              {label}
              <Input
                type='number'
                min={key === 'limitedTo' ? 1 : 0}
                value={item[key] ?? ''}
                required={key === 'price'}
                oninput={e =>
                  update({
                    [key]: e.target.value === '' ? null : Number(e.target.value)
                  })
                }
              />
            </label>
          ))}
        </div>
        <label>
          <input
            type='checkbox'
            checked={item.isForSale}
            onchange={e => update({ isForSale: e.target.checked })}
          />
          For sale
        </label>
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
        {error && <Notice>{error}</Notice>}
        <button className='primary' type='submit'>
          {isLoading ? 'Saving…' : item.id ? 'Save changes' : 'Create item'}
        </button>
      </fieldset>
    </form>
  );
};
