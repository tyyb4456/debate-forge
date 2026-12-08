// debate-ui/src/pages/Profile.jsx

import { useState, useEffect } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { API_ROOT, DUMMY_USER_ID } from '../services/config';
import {
  ArrowLeft,
  Trophy,
  Target,
  TrendingUp,
  TrendingDown,
  Minus,
  Zap,
  BarChart2,
  Calendar,
  Flame,
  Star,
  Award,
  Brain,
  BookOpen,
  ChevronRight,
  Pencil,
} from 'lucide-react';

const PRIMARY = 'var(--color-ap-ink)';
const MUTED = 'var(--color-ap-muted)';

const KICKER =
  'text-[11px] font-semibold uppercase leading-tight tracking-[0.18em] text-ap-muted';

const BTN =
  'clay-btn clay-btn-accent inline-flex items-center justify-center gap-2 px-5 font-semibold leading-none text-ap-accent-ink hover:bg-ap-accent/85 disabled:cursor-not-allowed disabled:opacity-50';

const BTN_GHOST =
  'clay-btn clay-btn-ghost inline-flex items-center justify-center gap-2 px-4 font-medium leading-none text-ap-ink hover:bg-ap-ink/5 disabled:cursor-not-allowed disabled:opacity-50';

// ─── Badge icon map ───────────────────────────────────────────────────────────
const BADGE_ICONS = {
  'Fallacy Hunter': { icon: Target, color: 'var(--color-ap-gold)' },
  'Open Mind': { icon: Brain, color: 'var(--color-ap-ink)' },
  'Depth Seeker': { icon: BookOpen, color: 'var(--color-ap-blue)' },
  'Marathon Debater': { icon: Flame, color: 'var(--color-ap-peach)' },
  default: { icon: Award, color: 'var(--color-ap-mint)' },
};

function getBadgeConfig(name) {
  return BADGE_ICONS[name] || BADGE_ICONS.default;
}

// ─── Tiny bar chart ───────────────────────────────────────────────────────────
function MiniBarChart({ data }) {
  if (!data || data.length === 0)
    return <p className="text-sm text-ap-muted">Not enough data yet.</p>;

  const validData = data.filter((d) => d.argument_strength != null);
  if (validData.length === 0)
    return <p className="text-sm text-ap-muted">No strength data recorded yet.</p>;

  const maxVal = Math.max(...data.map((d) => d.argument_strength || 0), 1);
  const CHART_HEIGHT = 88;

  return (
    <div
      role="img"
      aria-label={`Argument strength across ${data.length} debate${
        data.length === 1 ? '' : 's'
      }`}
      className="flex items-end gap-[7px]"
      style={{ height: `${CHART_HEIGHT}px` }}
    >
      {data.map((d, i) => {
        const strength = d.argument_strength;
        const barHeight =
          strength != null ? Math.max((strength / maxVal) * CHART_HEIGHT, 5) : 7;

        const perf = d.performance;
        const color =
          perf === 'excellent'
            ? 'var(--color-ap-mint)'
            : perf === 'good'
              ? 'var(--color-ap-blue)'
              : perf === 'fair'
                ? 'var(--color-ap-gold)'
                : perf === 'poor'
                  ? 'var(--color-ap-peach)'
                  : 'var(--color-ap-line)';

        return (
          <div
            key={i}
            className="group relative flex h-full flex-1 items-end justify-center"
          >
            <div className="pointer-events-none absolute bottom-[calc(100%_+_8px)] left-1/2 z-[5] -translate-x-1/2 whitespace-nowrap clay-panel-sm px-2.5 py-1.5 text-[11px] leading-snug text-ap-panel-ink opacity-0 transition-opacity group-hover:opacity-100">
              {d.topic?.length > 20 ? d.topic.slice(0, 20) + '…' : d.topic}
              <br />
              {strength != null ? `Strength: ${strength.toFixed(1)}` : 'No data'}
            </div>

            <div
              className="w-full max-w-[44px] origin-bottom rounded-t-[2px] transition-transform duration-500"
              style={{
                height: '100%',
                transform: `scaleY(${barHeight / CHART_HEIGHT})`,
                backgroundColor: strength != null ? color : 'var(--color-ap-line)',
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

// ─── Stat card ────────────────────────────────────────────────────────────────
function StatCard({ label, value, sub, icon, accent = PRIMARY }) {
  const Icon = icon;
  return (
    <Motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="clay clay-interactive flex flex-col gap-2.5 p-[18px]"
    >
      <div className="flex items-center justify-between gap-2">
        <p className={KICKER}>{label}</p>
        <div
          className="clay-sm inline-flex h-[26px] w-[26px] items-center justify-center"
          style={{ color: accent }}
        >
          <Icon size={14} />
        </div>
      </div>
      <p className="text-3xl font-bold leading-none tracking-[-0.045em] tabular-nums text-ap-ink">
        {value}
      </p>
      {sub && <p className="text-sm text-ap-muted">{sub}</p>}
    </Motion.div>
  );
}

// ─── Skill ring ───────────────────────────────────────────────────────────────
function SkillRing({ skill = 0.5, label = 'Intermediate' }) {
  const pct = Math.round(skill * 100);
  const r = 52;
  const circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;

  return (
    <div
      role="img"
      aria-label={`Skill ${pct} out of 100 — ${label}`}
      className="flex flex-col items-center gap-2.5"
    >
      <div className="relative h-[124px] w-[124px]">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          <circle
            cx="60"
            cy="60"
            r={r}
            className="fill-none stroke-ap-panel-ink/20"
            strokeWidth="10"
          />
          <Motion.circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke="var(--color-ap-accent)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circ}
            initial={{ strokeDashoffset: circ }}
            animate={{ strokeDashoffset: circ - dash }}
            transition={{ duration: 1.2, ease: 'easeOut', delay: 0.3 }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold leading-none tracking-[-0.04em] tabular-nums text-ap-panel-ink">
            {pct}
          </span>
          <span className="mt-1 text-[10px] font-semibold tracking-[0.12em] text-ap-panel-muted">
            /100
          </span>
        </div>
      </div>
      <span className="clay-pill border border-ap-panel-ink/20 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-ap-panel-ink">
        {label}
      </span>
    </div>
  );
}

// ─── Performance donut ────────────────────────────────────────────────────────
function PerfBreakdown({ breakdown }) {
  breakdown = breakdown || {};
  const entries = [
    { key: 'excellent', color: 'var(--color-ap-mint)', label: 'Excellent' },
    { key: 'good', color: 'var(--color-ap-blue)', label: 'Good' },
    { key: 'fair', color: 'var(--color-ap-gold)', label: 'Fair' },
    { key: 'poor', color: 'var(--color-ap-peach)', label: 'Poor' },
  ];
  const total = entries.reduce((s, e) => s + (breakdown[e.key] || 0), 0);
  if (total === 0)
    return <p className="text-sm text-ap-muted">No completed debates yet.</p>;

  return (
    <div
      role="img"
      aria-label={`Performance breakdown: ${entries
        .map((e) => `${e.label} ${breakdown[e.key] || 0}`)
        .join(', ')}`}
      className="flex w-full flex-col gap-2.5"
    >
      {entries.map(({ key, color, label }) => {
        const val = breakdown[key] || 0;
        const pct = total > 0 ? Math.round((val / total) * 100) : 0;
        return (
          <div key={key} className="flex items-center gap-2.5">
            <span className="w-[66px] shrink-0 text-sm font-medium text-ap-ink-soft">
              {label}
            </span>
            <div className="clay-track h-2 flex-1 overflow-hidden">
              <Motion.div
                className="h-full w-full origin-left rounded-full"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: pct / 100 }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                style={{ backgroundColor: color }}
              />
            </div>
            <span className="w-6 shrink-0 text-right text-sm font-semibold tabular-nums text-ap-ink">
              {val}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ─── Trend icon ───────────────────────────────────────────────────────────────
function TrendIcon({ trend }) {
  if (trend === 'improving')
    return <TrendingUp size={17} style={{ color: 'var(--color-ap-mint)' }} />;
  if (trend === 'declining')
    return <TrendingDown size={17} style={{ color: 'var(--color-ap-danger)' }} />;
  return <Minus size={17} className="text-ap-muted" />;
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function Profile() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [savingName, setSavingName] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_ROOT}/user/${DUMMY_USER_ID}/profile`);
        if (!res.ok) throw new Error(`${res.status}`);
        setProfile(await res.json());
      } catch {
        setError('Could not load profile. Make sure the backend is running.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading)
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-3.5 bg-ap-bg font-sans text-ap-ink">
        <span className="h-[34px] w-[34px] animate-spin rounded-full border-2 border-ap-line border-t-ap-ink" />
        <p className="text-sm text-ap-muted">Loading profile…</p>
      </div>
    );

  // ── Error ──────────────────────────────────────────────────────────────────
  if (error)
    return (
      <div className="flex min-h-svh items-center justify-center bg-ap-bg p-6 font-sans text-ap-ink">
        <div className="clay w-full max-w-[380px] p-8 text-center">
          <div className="mx-auto mb-4 clay-panel-sm inline-flex h-12 w-12 items-center justify-center text-2xl font-bold text-ap-panel-ink">
            !
          </div>
          <p className="text-2xl font-bold tracking-[-0.035em]">Oops</p>
          <p className="mt-2.5 text-sm leading-relaxed text-ap-ink-soft">{error}</p>
          <button
            onClick={() => navigate('/')}
            className={`${BTN} mt-6 w-full`}
          >
            Go home
          </button>
        </div>
      </div>
    );

  const user = profile.user || {};
  const stats = profile.stats || {};
  const achievements = profile.achievements || {};
  const recent_debates = profile.recent_debates || [];
  const growth_trajectory = profile.growth_trajectory || [];
  const achievementList = achievements.list ?? [];
  const achievementTotal = achievements.total ?? 0;
  const skillTrend = stats.skill_trend ?? 'insufficient_data';
  const tabs = ['overview', 'achievements', 'history'];

  const handleSaveName = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    setSavingName(true);
    try {
      const res = await fetch(`${API_ROOT}/user/${DUMMY_USER_ID}/update`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: trimmed }),
        }
      );
      if (res.ok) {
        setProfile((prev) => ({
          ...prev,
          user: { ...prev.user, username: trimmed },
        }));
        setEditingName(false);
      }
    } finally {
      setSavingName(false);
    }
  };

  return (
    <div className="min-h-svh bg-ap-bg pb-[72px] font-sans text-ap-ink selection:bg-ap-accent selection:text-ap-accent-ink">
      <header className="sticky top-0 z-20 border-b border-ap-line bg-ap-bg">
        <div className="mx-auto flex min-h-[68px] w-full max-w-[1120px] items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-3.5">
            <button
              onClick={() => navigate('/')}
              className={`${BTN_GHOST} h-[38px] px-3 text-sm text-ap-ink-soft`}
            >
              <ArrowLeft size={16} />
              Back
            </button>
            <span className="hidden h-6 w-px bg-ap-line sm:block" aria-hidden="true" />
            <button
              onClick={() => navigate('/')}
              className="hidden items-center gap-2.5 text-lg font-bold tracking-[-0.025em] text-ap-ink sm:inline-flex"
            >
              <span
                className="venom-eye inline-flex h-[28px] w-[28px] items-center justify-center rounded-[9px]"
                aria-hidden="true"
              />
              <span className="font-display">DebateAI</span>
            </button>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-[11px] font-semibold uppercase tracking-[0.18em] text-ap-muted sm:inline">
              Profile
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1120px] px-5 pt-8 sm:px-8 sm:pt-12">
        {/* ── Hero card ── */}
        <Motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="clay grid overflow-hidden min-[900px]:grid-cols-[minmax(0,1.55fr)_minmax(240px,0.75fr)]"
        >
          <div className="flex min-w-0 items-center gap-5 p-6 sm:p-9 max-[700px]:flex-col max-[700px]:items-start">
          <div className="inline-flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-[20px] border border-ap-accent/25 bg-ap-surface font-display text-3xl font-semibold tracking-[-0.03em] text-ap-ink shadow-[0_4px_12px_rgba(0,0,0,0.4)]">
            {(user.username || 'D').charAt(0).toUpperCase()}
          </div>

            <div className="min-w-0">
              <span className={KICKER}>Profile</span>

              {editingName ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    autoFocus
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveName();
                      if (e.key === 'Escape') setEditingName(false);
                    }}
                    className="clay-inset h-[38px] w-[190px] px-3 text-sm font-semibold text-ap-ink outline-none transition-colors focus:border-ap-line-strong"
                    maxLength={50}
                  />
                  <button
                    onClick={handleSaveName}
                    disabled={savingName}
                    className={`${BTN} h-[38px] px-4 text-xs`}
                  >
                    {savingName ? 'Saving…' : 'Save'}
                  </button>
                  <button
                    onClick={() => setEditingName(false)}
                    className={`${BTN_GHOST} h-[38px] px-3 text-xs`}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="mt-1.5 flex min-w-0 items-center gap-2">
                  <h1 className="truncate font-display text-2xl font-semibold leading-tight tracking-[-0.035em] text-ap-ink sm:text-3xl max-[700px]:whitespace-normal">
                    {user.username || 'Debater'}
                  </h1>
                  <button
                    onClick={() => {
                      setNameInput(user.username || '');
                      setEditingName(true);
                    }}
                    className="clay-icon inline-flex h-7 w-7 shrink-0 items-center justify-center text-ap-muted hover:text-ap-ink"
                    title="Edit name"
                    aria-label="Edit name"
                  >
                    <Pencil size={14} />
                  </button>
                </div>
              )}

              <p className="mt-1.5 text-sm text-ap-ink-soft">
                {user.email || 'Anonymous User'}
              </p>
              <p className="mt-1 text-[11px] text-ap-muted">
                Member since{' '}
                {user.member_since
                  ? new Date(user.member_since).toLocaleDateString('en-US', {
                      month: 'long',
                      year: 'numeric',
                    })
                  : '—'}
              </p>
            </div>
          </div>

          <div className="clay-panel-sm flex items-center justify-center rounded-none border-t border-ap-line p-6 text-ap-panel-ink min-[900px]:border-l min-[900px]:border-t-0">
            <SkillRing skill={user.current_skill_level} label={user.skill_label} />
          </div>
        </Motion.div>

        {/* ── Tabs ── */}
        <div
          role="tablist"
          aria-label="Profile sections"
          className="clay-inset my-7 flex gap-1 p-1.5"
        >
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              id={`tab-${t}`}
              aria-selected={activeTab === t}
              aria-controls={`panel-${t}`}
              onClick={() => setActiveTab(t)}
              className={`h-11 flex-1 rounded-ap-sm px-3 text-[11px] font-semibold uppercase tracking-[0.1em] transition-colors max-[480px]:px-1.5 max-[480px]:text-[10px] ${
                activeTab === t ? 'clay-panel-sm bg-ap-panel text-ap-panel-ink'
                  : 'text-ap-muted hover:text-ap-ink'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {/* ══════════════ OVERVIEW TAB ══════════════ */}
          {activeTab === 'overview' && (
            <Motion.div
              key="overview"
              role="tabpanel"
              id="panel-overview"
              aria-labelledby="tab-overview"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex flex-col gap-5"
            >
              <div className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4 max-[480px]:grid-cols-1">
                <StatCard
                  label="Total Debates"
                  value={stats.total_debates}
                  icon={BarChart2}
                />
                <StatCard
                  label="Completed"
                  value={stats.completed_debates}
                  icon={Trophy}
                  accent="var(--color-ap-mint)"
                />
                <StatCard
                  label="Avg Strength"
                  value={
                    stats.avg_argument_strength > 0
                      ? stats.avg_argument_strength.toFixed(1)
                      : '–'
                  }
                  sub="out of 10"
                  icon={Zap}
                  accent="var(--color-ap-gold)"
                />
                <StatCard
                  label="Fallacies"
                  value={stats.total_fallacies}
                  sub={`${(stats.avg_fallacies_per_debate ?? 0).toFixed(1)} per debate`}
                  icon={Target}
                  accent="var(--color-ap-peach)"
                />
              </div>

              <div className="grid gap-4 min-[900px]:grid-cols-2">
                <div className="clay p-5">
                  <p className={`${KICKER} mb-4`}>Performance breakdown</p>
                  <PerfBreakdown breakdown={stats.performance_breakdown} />
                </div>

                <div className="flex flex-col clay p-5">
                  <p className={`${KICKER} mb-4`}>Skill trend</p>
                  <div className="flex items-center gap-2.5">
                    <TrendIcon trend={skillTrend} />
                    <span className="text-xl font-bold capitalize tracking-[-0.03em] text-ap-ink">
                      {skillTrend === 'insufficient_data'
                        ? 'Not enough data yet'
                        : skillTrend.charAt(0).toUpperCase() +
                          skillTrend.slice(1)}
                    </span>
                    {stats.improvement_percentage != null && (
                      <span
                        className="ml-auto text-sm font-bold tabular-nums"
                        style={{
                          color:
                            stats.improvement_percentage > 0
                              ? 'var(--color-ap-mint)'
                              : stats.improvement_percentage < 0
                                ? 'var(--color-ap-danger)'
                                : MUTED,
                        }}
                      >
                        {stats.improvement_percentage > 0 ? '+' : ''}
                        {stats.improvement_percentage}%
                      </span>
                    )}
                  </div>
                  <div className="mt-3.5 flex flex-wrap gap-x-3.5 gap-y-1 text-sm text-ap-ink-soft">
                    <span>
                      Preferred:{' '}
                      <strong className="font-semibold text-ap-ink">
                        {stats.preferred_difficulty
                          ? stats.preferred_difficulty.charAt(0).toUpperCase() +
                            stats.preferred_difficulty.slice(1)
                          : '–'}
                      </strong>
                    </span>
                  </div>
                  <p className="mt-auto border-t border-ap-line pt-3.5 text-sm text-ap-muted">
                    {achievementTotal} achievement
                    {achievementTotal !== 1 ? 's' : ''} earned
                  </p>
                </div>
              </div>

              <div className="clay p-5">
                <p className={`${KICKER} mb-4`}>Argument strength over time</p>
                <MiniBarChart data={growth_trajectory} />
                <p className="mt-3.5 text-right text-[11px] text-ap-muted">
                  Each bar = one completed debate
                </p>
              </div>
            </Motion.div>
          )}

          {/* ══════════════ ACHIEVEMENTS TAB ══════════════ */}
          {activeTab === 'achievements' && (
            <Motion.div
              key="achievements"
              role="tabpanel"
              id="panel-achievements"
              aria-labelledby="tab-achievements"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
            >
              {achievementList.length === 0 ? (
                <div className="clay flex flex-col items-center gap-2.5 px-6 py-14 text-center">
                  <div className="mb-1 clay-sm inline-flex h-[52px] w-[52px] items-center justify-center text-ap-gold">
                    <Star size={26} />
                  </div>
                  <p className="text-xl font-bold tracking-[-0.03em] text-ap-ink">
                    No achievements yet
                  </p>
                  <p className="max-w-[34ch] text-sm leading-relaxed text-ap-muted">
                    Complete debates to earn badges. Try debating with few fallacies
                    or going deep on a topic!
                  </p>
                  <button
                    onClick={() => navigate('/')}
                    className={`${BTN} mt-2 h-[38px] px-4 text-sm`}
                  >
                    Start a debate
                  </button>
                </div>
              ) : (
                <div className="grid gap-3.5 min-[900px]:grid-cols-2">
                  {achievementList.map((a, i) => {
                    const cfg = getBadgeConfig(a.badge_name);
                    const Icon = cfg.icon;
                    return (
                      <Motion.div
                        key={i}
                        initial={{ opacity: 0, scale: 0.97 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: i * 0.05 }}
                        className="clay clay-interactive flex items-start gap-3.5 p-[18px]"
                      >
                        <div
                          className="clay-sm inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center"
                          style={{ color: cfg.color }}
                        >
                          <Icon size={22} />
                        </div>
                        <div>
                          <p className="text-base font-semibold text-ap-ink">
                            {a.badge_name}
                          </p>
                          <p className="mt-1 text-sm leading-relaxed text-ap-ink-soft">
                            {a.description}
                          </p>
                          <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-ap-muted">
                            <Calendar size={11} />
                            {new Date(a.earned_at).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </p>
                        </div>
                      </Motion.div>
                    );
                  })}
                </div>
              )}
            </Motion.div>
          )}

          {/* ══════════════ HISTORY TAB ══════════════ */}
          {activeTab === 'history' && (
            <Motion.div
              key="history"
              role="tabpanel"
              id="panel-history"
              aria-labelledby="tab-history"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex flex-col gap-2.5"
            >
              {recent_debates.length === 0 ? (
                <div className="clay px-6 py-14 text-center">
                  <p className="text-xl font-bold tracking-[-0.03em] text-ap-muted">
                    No debates yet
                  </p>
                </div>
              ) : (
                recent_debates.map((d, i) => {
                  const isActive = !d.ended_at;
                  const perfColor =
                    d.performance === 'excellent'
                      ? 'var(--color-ap-mint)'
                      : d.performance === 'good'
                        ? 'var(--color-ap-blue)'
                        : d.performance === 'fair'
                          ? 'var(--color-ap-gold)'
                          : isActive
                            ? 'var(--color-ap-mint)'
                            : 'var(--color-ap-muted)';

                  return (
                    <Motion.div
                      key={d.session_id}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.06 }}
                      onClick={() =>
                        navigate(`/debate/${d.session_id}`, {
                          state: {
                            topic: d.topic,
                            difficulty: d.difficulty,
                            isResume: true,
                          },
                        })
                      }
                      className="clay clay-interactive flex cursor-pointer items-center gap-3.5 px-4 py-4 max-[700px]:gap-2.5 max-[700px]:px-3.5"
                    >
                      <div
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: perfColor }}
                      />

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-base font-semibold tracking-[-0.015em] text-ap-ink">
                          {d.topic}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                          <span className="clay-pill inline-flex h-6 items-center px-2.5 text-[11px] font-semibold capitalize text-ap-ink-soft">
                            {d.difficulty}
                          </span>
                          {isActive ? (
                            <span
                              className="text-[11px] font-semibold"
                              style={{ color: 'var(--color-ap-mint)' }}
                            >
                              ● Active
                            </span>
                          ) : (
                            d.performance && (
                              <span
                                className="text-[11px] font-semibold capitalize"
                                style={{ color: perfColor }}
                              >
                                {d.performance}
                              </span>
                            )
                          )}
                          <span className="text-[11px] text-ap-muted">
                            {new Date(d.started_at).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                        </div>
                      </div>

                      {d.avg_argument_strength != null && (
                        <div className="shrink-0 text-right max-[480px]:hidden">
                          <p className="text-2xl font-bold leading-none tracking-[-0.04em] tabular-nums text-ap-ink">
                            {d.avg_argument_strength.toFixed(1)}
                          </p>
                          <p className="mt-1 text-[10px] uppercase tracking-[0.08em] text-ap-muted">
                            strength
                          </p>
                        </div>
                      )}
                      <ChevronRight size={17} className="shrink-0 text-ap-muted" />
                    </Motion.div>
                  );
                })
              )}
            </Motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
