import { lazy } from 'react';

const KEY = 'luxe:reloadedForUpdate';

// lazy() that survives a new deploy: page files get new names on every build, so a tab opened
// before the deploy may ask for a file that no longer exists. Then reload once to fetch the new
// version instead of crashing. The flag stops a reload loop if the file is really unreachable.
export default function lazyPage(load) {
  return lazy(() =>
    load()
      .then((mod) => {
        try { sessionStorage.removeItem(KEY); } catch { /* storage blocked */ }
        return mod;
      })
      .catch((err) => {
        let reloaded = true;
        try { reloaded = sessionStorage.getItem(KEY) === '1'; } catch { /* storage blocked */ }
        if (!reloaded) {
          try { sessionStorage.setItem(KEY, '1'); } catch { /* storage blocked */ }
          window.location.reload();
          return new Promise(() => {}); // keep showing the spinner while the page reloads
        }
        throw err;
      })
  );
}
