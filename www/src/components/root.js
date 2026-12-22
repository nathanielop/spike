import { useEffect } from 'endr';

import App from '#src/components/app.js';
import Casino from '#src/components/casino/index.js';
import LoadingArea from '#src/components/loading-area.js';
import LoginOrSignup from '#src/components/login.js';
import Notice from '#src/components/notice.js';
import Notifications from '#src/components/notifications.js';
import Profile from '#src/components/profile.js';
import Store from '#src/components/store/index.js';
import disk from '#src/constants/disk.js';
import history from '#src/constants/history.js';
import rootContextQuery from '#src/constants/root-context-query.js';
import RootContext from '#src/constants/root-context.js';
import useLocation from '#src/hooks/use-location.js';
import usePave from '#src/hooks/use-pave.js';

const { Set } = globalThis;

const unauthenticatedPaths = new Set(['/login', '/register']);

export default () => {
  const urlLocation = useLocation();
  const grantKey = disk.get('grantKey');

  const { data, error, isLoading, execute } = usePave({
    query: rootContextQuery,
    skip: !grantKey
  });

  const unauthenticated = !grantKey || !data?.currentGrant;

  const canManageMatches = data?.currentGrant?.player?.isAdmin === true;
  const isProfilePath =
    urlLocation.pathname === '/profile' ||
    urlLocation.pathname.startsWith('/profile/');

  const redirectToCasino =
    urlLocation.pathname === '/profile/casino' ||
    urlLocation.pathname === '/casino/';
  const redirectToStore =
    (isProfilePath && urlLocation.query?.shop === '1') ||
    urlLocation.pathname === '/store/';

  useEffect(() => {
    if (unauthenticatedPaths.has(urlLocation.pathname)) {
      if (data?.currentGrant) history.replace('/');
      else return;
    } else if (!grantKey && !unauthenticatedPaths.has(urlLocation.pathname)) {
      history.replace('/login');
    } else if (redirectToCasino) {
      history.replace('/casino');
    } else if (redirectToStore) {
      history.replace('/store');
    }
  }, [urlLocation.pathname, data, grantKey, redirectToStore, redirectToCasino]);

  if (grantKey && error) {
    return (
      <div className='m-auto max-w-md p-6'>
        <Notice>{error}</Notice>
        <button className='secondary' onclick={execute}>
          Try again
        </button>
        <button
          className='subtle ml-5'
          onclick={() => {
            disk.set('grantKey', null);
            disk.set('paveCache', null);
            globalThis.location.replace('/login');
          }}
        >
          Back to sign in
        </button>
      </div>
    );
  }

  if (grantKey && !data && isLoading) {
    return <LoadingArea className='w-full h-full' />;
  }

  return (
    <RootContext
      value={{
        location: urlLocation,
        season: data?.currentSeason,
        player: data?.currentGrant?.player,
        canManageMatches,
        grant: data?.currentGrant
      }}
    >
      <div className='flex w-full h-full grow flex-col'>
        <Notifications />
        {unauthenticated ? (
          <LoginOrSignup onLogin={execute} />
        ) : urlLocation.pathname === '/casino' || redirectToCasino ? (
          <Casino />
        ) : urlLocation.pathname === '/store' || redirectToStore ? (
          <Store />
        ) : !canManageMatches || isProfilePath ? (
          <Profile reload={execute} />
        ) : (
          <App />
        )}
      </div>
    </RootContext>
  );
};
