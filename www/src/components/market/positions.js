import OptionPosition from '#src/components/market/option-position.js';

export default ({ portfolio, onUpdate, onBrowse }) => (
  <section className='space-y-4'>
    {portfolio.positions.length ? (
      <>
        <h2 className='font-bold text-xl'>Open positions</h2>
        {portfolio.positions.map(position => (
          <OptionPosition
            key={position.id + '-' + position.priceId + '-' + position.inPlay}
            position={position}
            onUpdate={onUpdate}
          />
        ))}
      </>
    ) : (
      <div className='panel p-6 text-center space-y-3'>
        <h2 className='font-bold text-xl'>No open options</h2>
        <button className='secondary' onclick={onBrowse}>
          Browse players
        </button>
      </div>
    )}
    {portfolio.history.length > 0 && (
      <>
        <h2 className='font-bold text-xl pt-2'>Closed positions</h2>
        {portfolio.history.map(position => (
          <OptionPosition key={'closed-' + position.id} position={position} />
        ))}
      </>
    )}
  </section>
);
