import { useRef, useState } from 'react';
import { API_ROOT, DUMMY_USER_ID } from '../services/config';
import Dialog from './Dialog';

export default function NameSetupModal({ isOpen, onComplete, onClose }) {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError('Use at least 2 characters.');
      return;
    }
    setSaving(true);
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
      setError('Your name was not saved. Check that the server is running, then try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      labelledBy="name-title"
      maxWidth="27rem"
      initialFocusRef={inputRef}
    >
      <h2 id="name-title" className="text-3xl">
        What should we call you?
      </h2>
      <p className="mt-3 text-ink-soft">
        Your name goes on your profile. You can change it there at any time.
      </p>
      <form onSubmit={handleSubmit} className="mt-6" noValidate>
        <label htmlFor="name-input" className="mb-1.5 block font-bold">
          Your name
        </label>
        <input
          ref={inputRef}
          id="name-input"
          className="field"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError('');
          }}
          maxLength={50}
          autoComplete="given-name"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'name-error' : undefined}
        />
        {error && (
          <p id="name-error" role="alert" className="mt-2 text-brick-deep">
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="submit" className="btn" disabled={saving}>
            {saving ? 'Saving…' : 'Save name'}
          </button>
          <button type="button" className="link" onClick={onClose}>
            Not now
          </button>
        </div>
      </form>
    </Dialog>
  );
}
