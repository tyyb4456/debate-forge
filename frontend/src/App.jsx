// debate-ui/src/App.jsx
import { lazy, Suspense, useLayoutEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  useLocation,
  useNavigationType,
} from 'react-router-dom';
import { LazyMotion, MotionConfig } from 'framer-motion';
import Landing from './pages/Landing';

const Debate = lazy(() => import('./pages/Debate'));
const Profile = lazy(() => import('./pages/Profile'));

// Only dialogs animate, so their code loads after the page does.
const loadMotion = () => import('./motion').then((m) => m.default);

/** New pages open at the top; Back and Forward keep the browser's position. */
function ScrollToTop() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  useLayoutEffect(() => {
    if (type !== 'POP') window.scrollTo(0, 0);
  }, [pathname, type]);
  return null;
}

function RouteFallback() {
  return (
    <p className="grid min-h-svh place-items-center text-chalk" role="status">
      Loading…
    </p>
  );
}

function NotFound() {
  return (
    <main className="shell grid min-h-svh content-center justify-items-start text-chalk">
      <h1 className="text-5xl">This page doesn&apos;t exist</h1>
      <p className="mt-4 text-baize-soft">
        The link may be old, or the address may have a typo.
      </p>
      <Link to="/" className="btn mt-8">
        Go to the home page
      </Link>
    </main>
  );
}

function App() {
  return (
    <LazyMotion features={loadMotion} strict>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <ScrollToTop />
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/debate/:sessionId" element={<Debate />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </MotionConfig>
    </LazyMotion>
  );
}

export default App;
