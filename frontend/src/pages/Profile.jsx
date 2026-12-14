// debate-ui/src/pages/Profile.jsx

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API_ROOT, DUMMY_USER_ID } from '../services/config';
import SceneCanvas from '../three/SceneCanvas';
import Logo from '../components/Logo';
import DebateList from '../components/DebateList';
import { usePageTitle } from '../hooks/usePageTitle';

const loadSkyline = () => import('../three/Skyline');

// The thresholds the backend uses to name a skill level.
const LEVELS = [
  { name: 'Beginner', from: 0, to: 50 },
  { name: 'Intermediate', from: 50, to: 65 },
  { name: 'Advanced', from: 65, to: 80 },
  { name: 'Expert', from: 80, to: 100 },
];

const PERFORMANCE = [
  ['excellent', 'Excellent'],
  ['good', 'Good'],
  ['fair', 'Fair'],
  ['poor', 'Poor'],
];

const TRENDS = {
  improving: 'Your scores are going up',
  declining: 'Your scores are slipping',
  stable: 'Your scores are holding steady',
};

const MAX_TOWERS = 12;

const formatDate = (value, options) => new Date(value).toLocaleDateString('en-US', options);

function SkillLevel({ skill = 0.5, label }) {
  const score = Math.round(skill * 100);
  return (
    <div className="w-full max-w-[26rem]">
      <p className="text-lg">
        <strong>{label}</strong>, {score} out of 100
      </p>
      <div
        className="mt-2 flex h-5 gap-1"
        role="img"
        aria-label={`Skill ${score} out of 100, ${label}`}
      >
        {LEVELS.map(({ name, from, to }) => (
          <span
            key={name}
            className="overflow-hidden rounded-[3px] bg-baize-deep"
            style={{ flexGrow: to - from, flexBasis: 0 }}
          >
            <span
              className="block h-full bg-butter"
              style={{
                width: `${Math.min(Math.max((score - from) / (to - from), 0), 1) * 100}%`,
              }}
            />
          </span>
        ))}
      </div>
    </div>
  );
}

function NameEditor({ name, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    setSaving(true);
    setFailed(false);
    try {
      const res = await fetch(`${API_ROOT}/user/${DUMMY_USER_ID}/update`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: trimmed }),
      });
      if (!res.ok) throw new Error(`${res.status}`);
      onSaved(trimmed);
      setEditing(false);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  if (!editing)
    return (
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
        <h1 className="min-w-0 text-[clamp(2.3rem,1.4rem+3.4vw,4rem)] [overflow-wrap:anywhere]">
          {name || 'Debater'}
        </h1>
        <button
          type="button"
          className="link"
          onClick={() => {
            setValue(name || '');
            setEditing(true);
          }}
        >
          Change name
        </button>
      </div>
    );

  return (
    <form onSubmit={save}>
      <label htmlFor="profile-name" className="mb-1.5 block font-bold">
        Your name
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <input
          id="profile-name"
          className="field max-w-[20rem]"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setEditing(false)}
          maxLength={50}
          autoFocus
        />
        <button type="submit" className="btn" disabled={saving || !value.trim()}>
          {saving ? 'Saving…' : 'Save name'}
        </button>
        <button type="button" className="link" onClick={() => setEditing(false)}>
          Cancel
        </button>
      </div>
      {failed && (
        <p role="alert" className="mt-2 font-bold text-butter">
          Your name was not saved. Try again.
        </p>
      )}
    </form>
  );
}

function StrengthSkyline({ debates }) {
  const navigate = useNavigate();
  const [active, setActive] = useState(-1);
  const onOpen = useCallback(
    (i) => navigate(`/debate/${debates[i].id}`, { state: { topic: debates[i].topic } }),
    [navigate, debates]
  );
  const sceneProps = useMemo(
    () => ({ debates, active, onHover: setActive, onOpen }),
    [debates, active, onOpen]
  );
  const shown = debates[active] ?? debates[debates.length - 1];

  return (
    <figure>
      <SceneCanvas
        load={loadSkyline}
        sceneProps={sceneProps}
        className="h-[clamp(15rem,38vh,24rem)] w-full"
      />
      <figcaption className="shell flex min-h-[4.5rem] flex-wrap items-baseline justify-between gap-x-8 gap-y-1 pb-6">
        <span className="min-w-0 truncate text-lg">
          <strong>{shown.strength.toFixed(1)}</strong> for “{shown.topic}”
        </span>
        <span className="text-baize-soft">
          {debates.length === 1
            ? 'Argument strength out of 10 in your finished debate.'
            : `Argument strength out of 10 in your last ${debates.length} finished debates.`}
        </span>
      </figcaption>
      <ol className="sr-only">
        {debates.map((d) => (
          <li key={d.id}>
            {d.topic}: {d.strength.toFixed(1)} out of 10
          </li>
        ))}
      </ol>
    </figure>
  );
}

export default function Profile() {
  usePageTitle('Your profile');
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_ROOT}/user/${DUMMY_USER_ID}/profile`);
        if (!res.ok) throw new Error(`${res.status}`);
        setProfile(await res.json());
      } catch {
        setError(true);
      }
    })();
  }, []);

  const trajectory = profile?.growth_trajectory;
  const skyline = useMemo(
    () =>
      (trajectory || [])
        .filter((d) => d.argument_strength != null)
        .slice(-MAX_TOWERS)
        .map((d) => ({ id: d.session_id, topic: d.topic, strength: d.argument_strength })),
    [trajectory]
  );

  if (error)
    return (
      <main className="shell grid min-h-svh content-center justify-items-start text-chalk">
        <h1 className="text-4xl">Your profile did not load</h1>
        <p className="mt-4 text-baize-soft">
          Check that the server is running, then reload this page.
        </p>
        <button type="button" className="btn mt-8" onClick={() => window.location.reload()}>
          Reload
        </button>
        <Link to="/" className="link mt-5">
          Go to the home page
        </Link>
      </main>
    );

  if (!profile)
    return (
      <p className="grid min-h-svh place-items-center text-chalk" role="status">
        Loading your profile…
      </p>
    );

  const user = profile.user || {};
  const stats = profile.stats || {};
  const achievements = profile.achievements?.list ?? [];
  const debates = profile.recent_debates || [];
  const breakdown = stats.performance_breakdown || {};
  const rated = PERFORMANCE.reduce((sum, [key]) => sum + (breakdown[key] || 0), 0);
  const change = stats.improvement_percentage;

  const facts = [
    ['Debates started', stats.total_debates ?? 0],
    ['Debates finished', stats.completed_debates ?? 0],
    [
      'Average strength',
      skyline.length > 0 ? `${stats.avg_argument_strength.toFixed(1)} out of 10` : 'Not scored yet',
    ],
    [
      'Fallacies caught',
      `${stats.total_fallacies ?? 0}, about ${(stats.avg_fallacies_per_debate ?? 0).toFixed(1)} per debate`,
    ],
    ['Usual difficulty', stats.preferred_difficulty || 'None yet'],
  ];

  return (
    <div className="min-h-svh bg-chalk">
      <div className="bg-baize text-chalk">
        <header className="shell flex h-16 items-center justify-between lg:h-20">
          <Logo />
          <Link to="/" className="link">
            New debate
          </Link>
        </header>

        <div className="shell flex flex-wrap items-end justify-between gap-x-12 gap-y-6 pb-4 pt-8">
          <div className="min-w-0">
            <NameEditor
              name={user.username}
              onSaved={(username) =>
                setProfile((p) => ({ ...p, user: { ...p.user, username } }))
              }
            />
            {user.member_since && (
              <p className="mt-2 text-baize-soft">
                Debating since {formatDate(user.member_since, { month: 'long', year: 'numeric' })}
              </p>
            )}
          </div>
          <SkillLevel skill={user.current_skill_level} label={user.skill_label} />
        </div>

        {skyline.length > 0 ? (
          <StrengthSkyline debates={skyline} />
        ) : (
          <div className="shell pb-14 pt-8">
            <p className="max-w-[46ch] text-lg">
              Finish a debate and it goes up here as a tower. The stronger your argument, the
              taller it stands.
            </p>
            <Link to="/" className="btn mt-6">
              Start debate
            </Link>
          </div>
        )}
      </div>

      <main className="shell grid gap-x-20 gap-y-14 py-[clamp(3rem,8vh,5rem)] lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="debates-title">
          <h2 id="debates-title" className="text-2xl">
            Your debates
          </h2>
          <div className="mt-3">
            {debates.length > 0 ? (
              <DebateList debates={debates} />
            ) : (
              <p className="text-ink-soft">You have not started a debate yet.</p>
            )}
          </div>
        </section>

        <div className="grid content-start gap-12">
          <section aria-labelledby="numbers-title">
            <h2 id="numbers-title" className="text-2xl">
              So far
            </h2>
            {TRENDS[stats.skill_trend] && (
              <p className="mt-3 text-lg">
                {TRENDS[stats.skill_trend]}
                {change ? `, ${Math.abs(change)}% ${change > 0 ? 'above' : 'below'} your first debates.` : '.'}
              </p>
            )}
            <dl className="mt-4 grid gap-2.5">
              {facts.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-6">
                  <dt className="text-ink-soft">{label}</dt>
                  <dd className="text-right font-bold first-letter:uppercase">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {rated > 0 && (
            <section aria-labelledby="results-title">
              <h2 id="results-title" className="text-2xl">
                How your debates were rated
              </h2>
              <dl className="mt-4 grid gap-2.5">
                {PERFORMANCE.map(([key, label]) => {
                  const count = breakdown[key] || 0;
                  return (
                    <div key={key} className="grid grid-cols-[5.5rem_1fr_2rem] items-center gap-3">
                      <dt>{label}</dt>
                      <dd className="contents">
                        <span className="h-4" aria-hidden="true">
                          <span
                            className="block h-full rounded-[3px] bg-ink"
                            style={{ width: `${(count / rated) * 100}%` }}
                          />
                        </span>
                        <span className="text-right font-bold tabular-nums">{count}</span>
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          )}

          <section aria-labelledby="badges-title">
            <h2 id="badges-title" className="text-2xl">
              Badges
            </h2>
            {achievements.length > 0 ? (
              <ul className="mt-4 grid gap-5">
                {achievements.map((a, i) => (
                  <li key={i}>
                    <p>
                      <strong className="rounded-[4px] bg-butter px-1.5 py-0.5">
                        {a.badge_name}
                      </strong>
                    </p>
                    <p className="mt-1.5">{a.description}</p>
                    <p className="text-base text-ink-soft">
                      Earned{' '}
                      {formatDate(a.earned_at, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-ink-soft">
                Badges come from finished debates: few fallacies, long exchanges, good use of
                evidence.
              </p>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
