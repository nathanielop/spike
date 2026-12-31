import Input from '#src/components/input.js';
import formatNumber from '#src/functions/format-number.js';

export default ({ label, amount, onChange, maximum }) => {
  const id = label === 'Shares' ? 'share-count' : 'contract-count';
  return (
    <div>
      <label for={id} className='font-bold text-sm'>
        {label}
      </label>
      <div className='mt-1 flex gap-2'>
        <Input
          id={id}
          inputmode='numeric'
          className='min-w-0 flex-1'
          value={amount}
          oninput={e => onChange(e.target.value.trim())}
        />
        <button
          type='button'
          className='secondary'
          disabled={!maximum}
          onclick={() => onChange(String(maximum))}
        >
          Max
        </button>
      </div>
      {maximum > 0 &&
        (!/^\d+$/.test(amount) ||
          Number(amount) < 1 ||
          Number(amount) > maximum) && (
          <p role='alert' className='text-red-700 text-sm mt-1'>
            Choose 1 to {formatNumber(maximum)} whole {label.toLowerCase()}.
          </p>
        )}
    </div>
  );
};
