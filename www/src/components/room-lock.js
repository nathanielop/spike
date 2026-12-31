import { useState } from 'endr';

import TabletIcon from '#src/components/icons/tablet.js';
import RoomLockDialog from '#src/components/room-lock-dialog.js';
import useRootContext from '#src/hooks/use-root-context.js';

export default () => {
  const { isRoomLocked } = useRootContext();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className='flex items-center gap-2 text-sm font-bold min-h-11 hover:text-lime-300'
        onclick={() => setOpen(true)}
      >
        <TabletIcon className='w-5 h-5' />
        {isRoomLocked ? 'Unlock' : 'Lock tablet'}
      </button>
      {open && <RoomLockDialog close={() => setOpen(false)} />}
    </>
  );
};
