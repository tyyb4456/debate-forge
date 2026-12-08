// debate-ui/src/App.jsx
import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import Landing from './pages/Landing';

const Debate = lazy(() => import('./pages/Debate'));
const Profile = lazy(() => import('./pages/Profile'));

function RouteFallback() {
  return (
    <div
      className="grid min-h-svh place-items-center bg-ap-bg font-sans text-sm text-ap-muted"
      aria-busy="true"
      aria-live="polite"
    >
      Loading…
    </div>
  );
}

function NotFound() {
  return (
    <div className="grid min-h-svh place-items-center bg-ap-bg px-6 text-center font-sans text-ap-ink">
      <div>
        <p className="font-display text-6xl font-semibold tracking-[-0.04em] text-ap-accent">
          404
        </p>
        <h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em]">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-ap-ink-soft">
          That route doesn&apos;t exist.
        </p>
        <Link
          to="/"
          className="clay-btn clay-btn-accent mt-6 inline-flex h-11 items-center justify-center px-5 text-sm font-semibold text-ap-accent-ink hover:bg-ap-accent/85"
        >
          Back to the arena
        </Link>
      </div>
    </div>
  );
}

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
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
  );
}

export default App;
