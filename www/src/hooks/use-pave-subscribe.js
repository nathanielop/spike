import { useEffect, useRef } from 'endr';
import mergeRefs from 'pave/src/merge-refs.js';

import config from '#src/config.js';
import useEvent from '#src/hooks/use-event.js';

const { WebSocket } = globalThis;

const { apiUrl } = config.jtspike;

let prevId = 0;

const subscriptionsById = {};
const createWs = () => {
  const _ws = new WebSocket(`${apiUrl.replace('http', 'ws')}/pave`);

  _ws.addEventListener('open', () => {
    Object.entries(subscriptionsById).forEach(([id, { query }]) =>
      send({ id, query })
    );
  });

  _ws.addEventListener('message', message => {
    const { id, data, error } = JSON.parse(message.data);
    subscriptionsById[id]?.[error ? 'onError' : 'onData']?.(
      error ? new Error(error) : data
    );
  });

  return _ws;
};

const ws = createWs();

const send = data => {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
};

export default ({
  onData: _onData,
  onError: _onError,
  query: _query,
  skip
}) => {
  const query = useRef(_query);
  const onData = useEvent(_onData);
  const onError = useEvent(_onError);

  useEffect(() => {
    query.current = mergeRefs(_query, query.current);
  }, [_query]);

  useEffect(() => {
    if (!skip) {
      const id = ++prevId;
      subscriptionsById[id] = { query: query.current, onData, onError };
      send({ id, query });
      return () => {
        delete subscriptionsById[id];
        send({ id, stop: true });
      };
    }
  }, [onData, onError, skip]);
};
