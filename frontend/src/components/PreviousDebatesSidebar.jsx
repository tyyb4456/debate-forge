import { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import * as Motion from 'framer-motion/m';
import { X } from 'lucide-react';
import { DUMMY_USER_ID } from '../services/config';
import { request } from '../services/api';
import { useDialogA11y } from '../hooks/useDialogA11y';
import DebateList from './DebateList';

const fetchDebates = async () => {
  const res = await request(`/user/${DUMMY_USER_ID}/history?limit=20`);
  if (!res.ok) throw new Error('Failed to fetch');
  return (await res.json()).debates || [];
};

function Drawer({ onClose }) {
  const [debates, setDebates] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const ref = useRef(null);
  useDialogA11y({ isOpen: true, onClose, containerRef: ref });

  useEffect(() => {
    let stale = false;
    fetchDebates()
      .then((list) => !stale && setDebates(list))
      .catch(() => !stale && setFailed(true));
    return () => {
      stale = true;
    };
  }, [attempt]);

  return (
    <>
      <Motion.div
        className="fixed inset-0 z-[70] bg-[#05201999]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
      />
      <Motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-title"
        tabIndex={-1}
        className="fixed inset-y-0 right-0 z-[80] flex w-full max-w-[28rem] flex-col bg-chalk text-ink outline-none"
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
      >
        <div className="flex items-center justify-between gap-4 px-6 pb-4 pt-6">
          <h2 id="history-title" className="text-2xl">
            Past debates
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close past debates"
            className="-mr-2 grid h-11 w-11 place-items-center rounded-md hover:bg-chalk-2"
          >
            <X size={22} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8">
          {failed ? (
            <div role="alert">
              <p>Your debates could not be loaded. Check that the server is running.</p>
              <button
                type="button"
                className="btn btn-small mt-4"
                onClick={() => {
                  setFailed(false);
                  setAttempt((n) => n + 1);
                }}
              >
                Try again
              </button>
            </div>
          ) : debates === null ? (
            <p className="text-ink-soft" role="status">
              Loading your debates…
            </p>
          ) : debates.length === 0 ? (
            <p className="max-w-[34ch] text-ink-soft">
              Nothing here yet. Start a debate and you can come back to it from this list.
            </p>
          ) : (
            <DebateList debates={debates} onOpen={onClose} />
          )}
        </div>
      </Motion.div>
    </>
  );
}

export default function PreviousDebatesSidebar({ isOpen, onClose }) {
  return <AnimatePresence>{isOpen && <Drawer key="drawer" onClose={onClose} />}</AnimatePresence>;
}
