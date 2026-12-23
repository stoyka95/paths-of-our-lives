import { lazy, Suspense, useEffect } from 'react';
import { useLanguage } from './i18n/index.ts';
import { matchRoute } from './routes.ts';
import { HomeScreen } from './screens/HomeScreen.tsx';
import { Loading } from './screens/Loading.tsx';
import { NotFoundScreen } from './screens/NotFoundScreen.tsx';

// Three.js se nesmí dostat do balíčku mobilního ovladače, proto jen dynamický import.
const LocalScreen = lazy(() => import('./screens/local/LocalScreen.tsx'));
const TableScreen = lazy(() => import('./screens/room/TableScreen.tsx'));
const ControllerScreen = lazy(() => import('./screens/room/ControllerScreen.tsx'));
const DevUi = lazy(() => import('./dev/DevUi.tsx'));
const DevPortraits = lazy(() => import('./scene/dev/Portraits.tsx'));
const DevScene = lazy(() => import('./scene/dev/DevScene.tsx'));

export function App() {
  const language = useLanguage((store) => store.language);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const route = matchRoute(window.location.pathname, import.meta.env.DEV);
  switch (route.screen) {
    case 'home':
      return <HomeScreen />;
    case 'local':
      return (
        <Suspense fallback={<Loading />}>
          <LocalScreen />
        </Suspense>
      );
    case 'table':
      return (
        <Suspense fallback={<Loading />}>
          <TableScreen code={route.code} />
        </Suspense>
      );
    case 'controller':
      return (
        <Suspense fallback={<Loading />}>
          <ControllerScreen code={route.code} />
        </Suspense>
      );
    case 'devScene':
      return (
        <Suspense>
          <DevScene />
        </Suspense>
      );
    case 'devPortraits':
      return (
        <Suspense>
          <DevPortraits />
        </Suspense>
      );
    case 'devUi':
      return (
        <Suspense>
          <DevUi />
        </Suspense>
      );
    case 'notFound':
      return <NotFoundScreen />;
  }
}
