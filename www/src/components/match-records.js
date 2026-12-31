export default ({ series }) => {
  const records = series.teams.map(team =>
    series.teamRecords.find(record => record.teamId === team.id)
  );
  if (!records.every(Boolean)) return null;
  const [left, right] = records;
  return (
    <div className='match-records' aria-label='All-time series records'>
      <div title='All series played together by Team 1'>
        <span>Team 1 · Overall</span>
        <b>
          {left.wins}–{left.losses}
        </b>
      </div>
      <div title='Team 1 wins against Team 2 · Team 2 wins against Team 1'>
        <span>Head to head</span>
        <b>
          {left.headToHeadWins}–{right.headToHeadWins}
        </b>
      </div>
      <div title='All series played together by Team 2'>
        <span>Team 2 · Overall</span>
        <b>
          {right.wins}–{right.losses}
        </b>
      </div>
    </div>
  );
};
