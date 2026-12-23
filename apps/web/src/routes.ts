export type Route =
  | { screen: 'home' }
  | { screen: 'local' }
  | { screen: 'table'; code: string }
  | { screen: 'controller'; code: string }
  | { screen: 'devScene' }
  | { screen: 'devUi' }
  | { screen: 'devPortraits' }
  | { screen: 'notFound' };

const ROOM_PATH = /^\/(table|play)\/([A-Za-z0-9]{5})$/;

export function matchRoute(pathname: string, isDev: boolean): Route {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  if (path === '/') return { screen: 'home' };
  if (path === '/local') return { screen: 'local' };
  if (path === '/dev/ui' && isDev) return { screen: 'devUi' };
  if (path === '/dev/portraits' && isDev) return { screen: 'devPortraits' };
  if (path === '/dev/scene' && isDev) return { screen: 'devScene' };

  const room = ROOM_PATH.exec(path);
  if (room?.[1] && room[2]) {
    return { screen: room[1] === 'table' ? 'table' : 'controller', code: room[2].toUpperCase() };
  }
  return { screen: 'notFound' };
}
