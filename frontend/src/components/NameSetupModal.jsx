// debate-ui/src/components/NameSetupModal.jsx

import { useRef, useState } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { Sparkles, ArrowRight, X } from 'lucide-react';
import { API_ROOT, DUMMY_USER_ID } from '../services/config';
import { useDialogA11y } from '../hooks/useDialogA11y';

export default function NameSetupModal({ isOpen, onComplete, onClose }) {
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef(null);
  const inputRef = useRef(null);

  useDialogA11y({
    isOpen,
    onClose,
    containerRef: dialogRef,
    initialFocusRef: inputRef,
  });

  const handleSubmit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a name');
      return;
    }
    if (trimmed.length < 2) {
      setError('Name must be at least 2 characters');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_ROOT}/user/${DUMMY_USER_ID}/update`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: trimmed }),
      });
      if (!res.ok) throw new Error('Failed to save');
      onComplete(trimmed);
    } catch {
      setError('Could not save name. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleKey = (e) => {
    if (e.key === 'Enter') handleSubmit();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <Motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60"
          />

          <Motion.div
            initial={{ opacity: 0, scale: 0.97, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="name-setup-title"
              aria-describedby="name-setup-desc"
              tabIndex={-1}
              className="clay pointer-events-auto relative w-full max-w-[420px] p-6 font-sans text-ap-ink outline-none sm:p-8"
            >
              <button
                type="button"
                onClick={() => onClose?.()}
                aria-label="Close"
                className="clay-icon absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center text-ap-muted hover:text-ap-ink"
              >
                <X size={16} />
              </button>

              <div className="clay-panel-sm relative mb-5 inline-flex h-16 w-16 items-center justify-center text-2xl font-bold tracking-[-0.03em] text-ap-panel-ink">
                {name.trim().charAt(0).toUpperCase() || '?'}
                <span className="clay-accent absolute -right-[7px] -top-[7px] inline-flex h-6 w-6 items-center justify-center text-ap-accent-ink">
                  <Sparkles size={13} />
                </span>
              </div>

              <span className="text-[11px] font-semibold uppercase leading-tight tracking-[0.18em] text-ap-muted">
                One last thing
              </span>
              <h2
                id="name-setup-title"
                className="mt-2.5 text-3xl font-bold leading-[1.02] tracking-[-0.035em] sm:text-4xl"
              >
                What should we call you?
              </h2>
              <p
                id="name-setup-desc"
                className="mt-2.5 text-sm leading-relaxed text-ap-ink-soft"
              >
                We&apos;ll use this to personalize your experience.
              </p>

              <div className="mt-6 flex flex-col gap-2">
                <label htmlFor="name-setup-input" className="sr-only">
                  Your name
                </label>
                <input
                  ref={inputRef}
                  id="name-setup-input"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError('');
                  }}
                  onKeyDown={handleKey}
                  placeholder="Enter your name…"
                  maxLength={50}
                  autoComplete="off"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'name-setup-error' : undefined}
                  className={`clay-inset h-[46px] w-full px-3.5 text-base font-medium text-ap-ink outline-none transition-colors placeholder:text-ap-muted focus:bg-ap-surface ${
                    error
                      ? 'border-ap-danger'
                      : 'border-ap-line focus:border-ap-line-strong'
                  }`}
                />
                {error && (
                  <p
                    id="name-setup-error"
                    role="alert"
                    className="text-sm text-ap-danger"
                  >
                    {error}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={loading}
                className="clay-btn clay-btn-accent mt-4 inline-flex h-12 w-full items-center justify-center gap-2 px-5 text-[15px] font-semibold leading-none text-ap-accent-ink hover:bg-ap-accent/85 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  'Saving…'
                ) : (
                  <>
                    Let&apos;s go
                    <ArrowRight size={17} />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onClose?.()}
                className="mt-3 w-full cursor-pointer border-0 bg-transparent py-1 text-sm font-medium text-ap-muted transition-colors hover:text-ap-ink"
              >
                Maybe later
              </button>
            </div>
          </Motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
