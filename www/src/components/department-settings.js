import { useState } from 'endr';

import Input from '#src/components/input.js';
import Notice from '#src/components/notice.js';
import pave from '#src/constants/pave.js';
import useAsync from '#src/hooks/use-async.js';
import usePave from '#src/hooks/use-pave.js';

export default () => {
  const [term, setTerm] = useState('');
  const {
    data,
    error,
    execute: refresh,
    isLoading
  } = usePave({
    query: {
      departmentRoster: {
        departments: {},
        players: { id: {}, name: {}, department: {} }
      }
    }
  });
  const assign = useAsync(async ({ playerId, department }) => {
    try {
      await pave.executeUncached({
        query: {
          setDepartment: { $: { playerId, department: department || null } }
        }
      });
    } finally {
      await refresh();
    }
  });
  const { departments, players } = data?.departmentRoster ?? {};
  const rows = players?.filter(row =>
    row.name.toLowerCase().includes(term.trim().toLowerCase())
  );
  return (
    <details className='panel p-5 space-y-4'>
      <summary className='text-xl font-bold cursor-pointer'>
        Player departments
      </summary>
      <p className='muted'>
        Assignments save automatically. Department ETFs need two players.
        Invested funds update at the next daily rebalance.
      </p>
      {(error || assign.error) && <Notice>{error || assign.error}</Notice>}
      {error && (
        <button className='secondary' onclick={refresh}>
          Retry
        </button>
      )}
      <Input
        className='w-full'
        type='search'
        aria-label='Filter department roster'
        placeholder='Find a player'
        value={term}
        oninput={e => setTerm(e.target.value)}
      />
      <div className='department-roster'>
        {rows?.map(({ id, name, department }) => (
          <label key={id}>
            <span>{name}</span>
            <select
              aria-label={'Department for ' + name}
              disabled={isLoading || assign.isLoading}
              value={department ?? ''}
              onchange={event =>
                assign.execute({ playerId: id, department: event.target.value })
              }
            >
              <option value='' selected={!department}>
                Unassigned
              </option>
              {departments.map(value => (
                <option
                  key={value}
                  value={value}
                  selected={department === value}
                >
                  {value}
                </option>
              ))}
            </select>
          </label>
        ))}
        {rows?.length === 0 && <p className='muted'>No matching players.</p>}
      </div>
    </details>
  );
};
