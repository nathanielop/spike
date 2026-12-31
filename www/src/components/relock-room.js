import { useEffect } from 'endr';

import LoadingArea from '#src/components/loading-area.js';
import Notice from '#src/components/notice.js';
import setRoomLock from '#src/functions/set-room-lock.js';
import useAsync from '#src/hooks/use-async.js';

export default () => {
  const { execute, error } = useAsync(setRoomLock);
  useEffect(() => {
    execute();
  }, [execute]);

  if (!error) return <LoadingArea className='w-full h-full' />;
  return (
    <div className='m-auto max-w-md p-6'>
      <Notice>{error}</Notice>
      <button className='secondary' onclick={() => execute()}>
        Try again
      </button>
    </div>
  );
};
