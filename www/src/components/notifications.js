import { useCallback, useState } from 'endr';

import Notification from '#src/components/notification.js';
import notificationsApi from '#src/constants/notifications.js';

let id = 0;

export default () => {
  const [notifications, setNotifications] = useState([]);

  notificationsApi.add = useCallback(
    ({ children, duration = 5, type = 'info' }) => {
      if (children instanceof Error) type = 'error';
      const message = children?.message ?? children;
      setNotifications(arr => [{ id: ++id, type, message, duration }, ...arr]);
    },
    [setNotifications]
  );

  notificationsApi.remove = useCallback(
    ({ id }) => setNotifications(arr => arr.filter(item => item.id !== id)),
    [setNotifications]
  );

  return (
    <div className='notifications'>
      {notifications.map(notification => (
        <Notification key={notification.id} notification={notification} />
      ))}
    </div>
  );
};
