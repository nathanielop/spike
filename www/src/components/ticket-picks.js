import titleize from '#src/functions/titleize.js';

export default ({ ticket, teamName }) => {
  const count = Number(ticket.picksWinner) + ticket.pointProps.length;
  return (
    <div className='text-sm [overflow-wrap:anywhere]'>
      {count > 1 && (
        <span className='text-xs uppercase tracking-wide font-bold text-blue-700'>
          {count}-pick parlay
        </span>
      )}
      <strong className='block'>
        {teamName}
        {ticket.picksWinner && ' to win'}
      </strong>
      {ticket.pointProps.map(({ game, side, line }) => (
        <div key={game}>
          Game {game} · {titleize(side)} {line} points
        </div>
      ))}
    </div>
  );
};
