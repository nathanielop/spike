export default ({ label, cards, total, hidden }) => (
  <div className='casino-hand'>
    <p>
      {label} {total != null && <b>{total}</b>}
    </p>
    <div>
      {(cards ?? [null, null]).map((card, index) => (
        <span
          key={index}
          className='casino-card'
          data-red={card != null && card >= 13 && card < 39 ? 'yes' : undefined}
        >
          {card != null && (
            <>
              <strong>
                {'A 2 3 4 5 6 7 8 9 10 J Q K'.split(' ')[card % 13]}
              </strong>
              <b>{['♠', '♥', '♦', '♣'][Math.floor(card / 13)]}</b>
            </>
          )}
        </span>
      ))}
      {hidden && <span className='casino-card' aria-label='Face down' />}
    </div>
  </div>
);
