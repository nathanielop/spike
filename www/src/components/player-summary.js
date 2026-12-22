import SquarePenIcon from '#src/components/icons/square-pen.js';
import UserAvatar from '#src/components/user-avatar.js';
import formatNumber from '#src/functions/format-number.js';
import titleize from '#src/functions/titleize.js';

export default ({ player, season }) => (
  <div className='panel summary'>
    <div className='banner'>
      <div className='relative shrink-0'>
        <UserAvatar
          showItems
          resetShadow
          player={player}
          className='h-20 w-20'
          textClassName='text-2xl'
        />
        <a
          href='https://gravatar.com/profile'
          aria-label='Edit avatar on Gravatar'
          className='absolute -bottom-2 -right-2 z-10 bg-white text-slate-900 rounded-full border p-1.5'
        >
          <SquarePenIcon className='h-4 w-4' />
        </a>
      </div>
      <div className='min-w-0'>
        <div className='eyebrow'>Season {season.season}</div>
        <h1 className='display truncate'>{player.name}</h1>
        <p>
          {formatNumber(player.points)} points · {formatNumber(player.credits)}{' '}
          credits
        </p>
      </div>
    </div>
    <div className='metrics'>
      {[
        ['Wins', player.stats.wins],
        ['Losses', player.stats.losses],
        ['Win rate', Math.round(player.stats.winRate * 100) + '%'],
        ['Rank', player.stats.rank ? titleize(player.stats.rank) : 'Unranked']
      ].map(([label, value]) => (
        <div key={label}>
          <span>{label}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  </div>
);
