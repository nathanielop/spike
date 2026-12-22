import formatNumber from '#src/functions/format-number.js';

export default ({ amount, preview, remainingProfit }) => {
  const ready = preview?.canPlace;
  return (
    <div
      className='rounded-xl bg-[#101a30] px-4 py-3 text-white text-sm space-y-1.5 tabular-nums'
      aria-live='polite'
    >
      <div className='flex justify-between items-center gap-2'>
        <span>Net profit on win</span>
        <strong className='text-[#c2fc43] text-xl'>
          {ready ? `+${formatNumber(preview.profit)} cr` : '—'}
        </strong>
      </div>
      {ready && preview.boost > 0 && (
        <p className='text-xs text-slate-300'>
          {formatNumber(preview.baseProfit)} cr base +{' '}
          {formatNumber(preview.boost)} cr boost
        </p>
      )}
      <div className='flex justify-between gap-2'>
        <span>Total with stake returned</span>
        <strong>
          {ready ? `${formatNumber(amount + preview.profit)} cr` : '—'}
        </strong>
      </div>
      <div className='flex justify-between gap-2'>
        <span>Net loss on defeat</span>
        <strong>{ready ? `−${formatNumber(amount)} cr` : '—'}</strong>
      </div>
      <div className='flex justify-between gap-2 pt-2 text-xs text-slate-300 border-t border-white/20'>
        <span>Season profit limit remaining</span>
        <strong>{formatNumber(remainingProfit)} cr</strong>
      </div>
    </div>
  );
};
