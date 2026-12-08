// debate-ui/src/pages/Landing.jsx

import { useState, useEffect, useRef } from 'react';
import { motion as framerMotion, useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Flame,
  HelpCircle,
  History,
  Search,
  User,
} from 'lucide-react';
import { debateService } from '../services/debateService';
import { API_ROOT, DUMMY_USER_ID } from '../services/config';
import PreviousDebatesSidebar from '../components/PreviousDebatesSidebar';
import NameSetupModal from '../components/NameSetupModal';
import VenomButton from '../components/VenomButton';

const Motion = framerMotion;
const ease = [0.23, 1, 0.32, 1];

const CONTAINER = 'mx-auto w-full max-w-[1200px] px-[clamp(20px,4vw,56px)]';

const DIFFICULTIES = [
  { id: 'casual', label: 'Casual' },
  { id: 'standard', label: 'Standard' },
  { id: 'expert', label: 'Expert' },
];

const NAV_LINKS = [
  ['Arena', '#arena'],
  ['Specialists', '#specialists'],
  ['How it works', '#how'],
];

const STEPS = [
  {
    title: 'Name the motion',
    text: 'Type any topic and set the intensity. No setup, no account, no ceremony.',
  },
  {
    title: 'Argue the rounds',
    text: 'Your panel pushes back in real time, one specialist at a time.',
  },
  {
    title: 'Read the verdict',
    text: 'Get logic, evidence and clarity scores, plus a plan for the next round.',
  },
];

const SCORE_ROWS = [
  ['Logic', 72],
  ['Evidence', 51],
  ['Clarity', 84],
];

function Landing() {
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState('standard');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [showNameModal, setShowNameModal] = useState(false);
  const [username, setUsername] = useState(null);
  const navigate = useNavigate();
  const arenaRef = useRef(null);
  const inputRef = useRef(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const checkUser = async () => {
      try {
        const res = await fetch(`${API_ROOT}/user/${DUMMY_USER_ID}/profile`);
        const data = await res.json();
        if (!data.user.username) {
          setShowNameModal(true);
        } else {
          setUsername(data.user.username);
        }
      } catch {
        // Backend not ready yet; the page is still usable.
      }
    };
    checkUser();
  }, []);

  const handleStartDebate = async () => {
    if (!topic.trim()) {
      setError('Add a motion before entering the arena.');
      inputRef.current?.focus();
      return;
    }

    setError('');
    setLoading(true);
    try {
      const response = await debateService.startDebate(topic.trim(), difficulty);
      navigate(`/debate/${response.session_id}`, {
        state: { topic: topic.trim(), difficulty },
      });
    } catch {
      setError('Could not start the debate. Check that the server is running.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectDebate = (debate) => {
    navigate(`/debate/${debate.sessionId}`, {
      state: { topic: debate.topic, difficulty: debate.difficulty, isResume: true },
    });
  };

  const focusArena = () => {
    arenaRef.current?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'center',
    });
    window.setTimeout(
      () => inputRef.current?.focus({ preventScroll: true }),
      reduceMotion ? 0 : 420
    );
  };

  const enter = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 22 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.7, ease },
      };

  const reveal = (delay = 0, amount = 0.3) =>
    reduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 16 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount },
          transition: { duration: 0.5, ease, delay },
        };

  return (
    <div className="min-h-svh overflow-x-clip font-sans text-ap-ink antialiased">
      <header className="sticky top-0 z-50 border-b border-ap-line/70 bg-ap-bg/95">
        <nav
          className={`${CONTAINER} flex h-[74px] items-center justify-between gap-6 max-[760px]:h-[66px]`}
          aria-label="Main navigation"
        >
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex cursor-pointer items-center gap-3 border-0 bg-transparent p-0 text-ap-lead font-semibold tracking-[-0.03em] text-ap-ink"
          >
            <span className="venom-eye h-[30px] w-[30px] shrink-0 rounded-[10px]" aria-hidden="true" />
            <span className="font-display">DebateAI</span>
          </button>

          <ul className="flex items-center gap-1 max-[900px]:hidden">
            {NAV_LINKS.map(([label, href]) => (
              <li key={href}>
                <a
                  href={href}
                  className="block rounded-full px-3.5 py-2.5 text-ap-body font-medium text-ap-muted no-underline transition-colors hover:text-ap-ink"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="clay-icon inline-flex h-11 w-11 shrink-0 items-center justify-center text-ap-ink"
              aria-label="Debate history"
              title="Debate history"
            >
              <History size={17} />
            </button>
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="clay-icon inline-flex h-11 w-11 shrink-0 items-center justify-center text-ap-ink"
              aria-label="Your profile"
              title="Your profile"
            >
              <User size={17} />
            </button>
            <VenomButton
              onClick={focusArena}
              className="ml-1 h-10 whitespace-nowrap px-[18px] text-ap-body max-[760px]:hidden"
            >
              Start
              <ArrowRight size={15} />
            </VenomButton>
          </div>
        </nav>
      </header>

      <main>
        {/* ── Hero ───────────────────────────────────────────────── */}
        <section
          id="arena"
          className="relative scroll-mt-[88px] overflow-hidden pb-[clamp(56px,8vh,96px)] pt-[clamp(48px,8vh,92px)]"
        >
          <div className={`${CONTAINER} relative z-10`}>
            <div className="grid items-center gap-[clamp(40px,5.5vw,84px)] lg:grid-cols-12">
              <Motion.div className="lg:col-span-7" {...enter}>
                <h1 className="m-0 font-display text-ap-display font-semibold leading-[0.87] tracking-[-0.04em]">
                  Sharpen
                  <br />
                  your{' '}
                  <span className="relative isolate inline-block">
                    case
                    <span className="goo-underline" aria-hidden="true" />
                  </span>
                  .
                </h1>

                <p className="mt-7 max-w-[44ch] text-ap-lead leading-[1.5] text-ap-ink-soft">
                  Face four AI specialists who find the weak claim, demand the
                  evidence, and argue the other side harder than you expected.
                </p>

                <div className="mt-9 flex flex-wrap gap-3 max-[520px]:flex-col max-[520px]:items-stretch">
                  <VenomButton
                    onClick={focusArena}
                    className="h-[54px] px-7 text-ap-body"
                  >
                    Start a debate
                    <ArrowRight size={17} />
                  </VenomButton>
                  <VenomButton
                    as="a"
                    variant="ghost"
                    href="#how"
                    className="h-[54px] px-6 text-ap-body"
                  >
                    See how it works
                    <ArrowUpRight size={16} />
                  </VenomButton>
                </div>

                <ul className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm leading-snug text-ap-muted">
                  {['No sign-up', 'Four specialists', 'Instant verdict'].map(
                    (item, i) => (
                      <li key={item} className="flex items-center gap-5">
                        {i > 0 && (
                          <span
                            className="h-1.5 w-1.5 rotate-45 bg-ap-accent/70"
                            aria-hidden="true"
                          />
                        )}
                        {item}
                      </li>
                    )
                  )}
                </ul>
              </Motion.div>

              <Motion.div
                ref={arenaRef}
                className="lg:col-span-5"
                {...(reduceMotion
                  ? {}
                  : {
                      initial: { opacity: 0, y: 26 },
                      animate: { opacity: 1, y: 0 },
                      transition: { delay: 0.12, duration: 0.7, ease },
                    })}
              >
                <div className="clay-panel relative w-full max-w-[470px] overflow-hidden min-[1024px]:ml-auto max-[1024px]:max-w-[560px]">
                  <div className="p-[clamp(22px,3vw,32px)]">
                    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
                      <h2 className="m-0 font-display text-[1.65rem] font-semibold leading-none tracking-[-0.03em]">
                        New debate
                      </h2>
                      <span className="inline-flex items-center gap-2 pt-1 text-sm text-ap-panel-muted">
                        <span
                          className="venom-eye h-5 w-5 shrink-0 rounded-full"
                          aria-hidden="true"
                        />
                        {username
                          ? `Welcome back, ${username}`
                          : 'Four specialists ready'}
                      </span>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleStartDebate();
                      }}
                    >
                      <label
                        className="mb-2 block text-sm font-medium leading-tight text-ap-panel-muted"
                        htmlFor="lp-motion"
                      >
                        Motion
                      </label>
                      <input
                        ref={inputRef}
                        id="lp-motion"
                        type="text"
                        value={topic}
                        onChange={(e) => {
                          setTopic(e.target.value);
                          if (error) setError('');
                        }}
                        placeholder="e.g. AI will replace most jobs by 2040"
                        className="clay-inset-dark h-[52px] w-full px-4 text-ap-body font-medium text-ap-panel-ink transition-colors placeholder:font-normal placeholder:text-ap-panel-muted focus:border-ap-accent/70"
                        autoComplete="off"
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? 'lp-motion-error' : undefined}
                      />
                      {error ? (
                        <p
                          id="lp-motion-error"
                          className="mt-2.5 text-sm leading-snug text-ap-danger"
                          role="alert"
                        >
                          {error}
                        </p>
                      ) : (
                        <p className="mt-2.5 text-sm leading-snug text-ap-panel-muted">
                          A clear, arguable claim works best.
                        </p>
                      )}

                      <div className="mt-6">
                        <span
                          className="mb-2 block text-sm font-medium leading-tight text-ap-panel-muted"
                          id="lp-intensity-label"
                        >
                          Intensity
                        </span>
                        <div
                          className="clay-inset-dark grid grid-cols-3 gap-1 p-1.5"
                          role="group"
                          aria-labelledby="lp-intensity-label"
                        >
                          {DIFFICULTIES.map((level) => {
                            const active = difficulty === level.id;
                            return (
                              <button
                                key={level.id}
                                type="button"
                                onClick={() => setDifficulty(level.id)}
                                aria-pressed={active}
                                className={`h-10 cursor-pointer rounded-ap-sm text-sm transition-colors ${
                                  active
                                    ? 'clay-btn-accent bg-ap-accent font-semibold text-ap-accent-ink'
                                    : 'font-medium text-ap-panel-muted hover:bg-white/5 hover:text-ap-panel-ink'
                                }`}
                              >
                                {level.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <VenomButton
                        type="submit"
                        disabled={loading}
                        className="mt-6 h-[52px] w-full text-ap-body"
                      >
                        {loading ? (
                          <>
                            <svg
                              className="animate-spin"
                              width="20"
                              height="20"
                              viewBox="0 0 24 24"
                              aria-hidden="true"
                            >
                              <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="4"
                                fill="none"
                              />
                              <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                              />
                            </svg>
                            Preparing the arena…
                          </>
                        ) : (
                          <>
                            Enter the arena
                            <ArrowRight size={17} />
                          </>
                        )}
                      </VenomButton>
                    </form>

                    <p className="mt-4 text-sm leading-normal text-ap-panel-muted">
                      Your panel will challenge logic, evidence, assumptions and
                      pressure.
                    </p>
                  </div>
                </div>
              </Motion.div>
            </div>
          </div>
        </section>

        {/* ── Specialists (bento) ────────────────────────────────── */}
        <section
          id="specialists"
          className="scroll-mt-[88px] py-[clamp(72px,11vh,132px)]"
        >
          <div className={CONTAINER}>
            <div className="mb-[clamp(32px,4vw,52px)] grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-end">
              <Motion.h2
                className="m-0 font-display text-ap-head font-semibold leading-[0.95] tracking-[-0.035em]"
                {...reveal()}
              >
                Four specialists.
                <span className="mt-1 block text-ap-muted">
                  One weak spot at a time.
                </span>
              </Motion.h2>
              <Motion.p
                className="m-0 max-w-[44ch] text-ap-lead leading-[1.5] text-ap-ink-soft max-lg:max-w-[56ch]"
                {...reveal(0.08)}
              >
                Each one attacks a different part of your case, so the feedback
                is specific instead of generic.
              </Motion.p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {/* Analyzer — tall */}
              <Motion.article
                className="venom-card clay clay-interactive flex flex-col justify-between gap-8 p-[clamp(22px,3vw,34px)] md:row-span-2"
                {...reveal(0, 0.2)}
              >
                <div>
                  <div className="mb-6 flex items-center justify-between">
                    <span className="clay-icon inline-flex h-12 w-12 items-center justify-center text-ap-accent">
                      <Search size={20} />
                    </span>
                    <span className="text-sm font-medium text-ap-muted">Logic</span>
                  </div>
                  <h3 className="m-0 font-display text-[clamp(1.6rem,2.4vw,2.15rem)] font-semibold leading-[1.02] tracking-[-0.03em]">
                    Argument Analyzer
                  </h3>
                  <p className="mt-3 max-w-[46ch] text-ap-body leading-[1.6] text-ap-ink-soft">
                    Scores structure, claims and evidence, then names the exact
                    weakness in your case — no vague encouragement.
                  </p>
                </div>

                <div className="clay-inset p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm text-ap-muted">Sample score</span>
                    <span className="font-display text-2xl font-semibold tracking-[-0.03em] text-ap-ink">
                      6.7
                      <span className="ml-0.5 text-sm font-medium text-ap-muted">
                        /10
                      </span>
                    </span>
                  </div>
                  <div className="mt-3.5 flex flex-col gap-2.5">
                    {SCORE_ROWS.map(([label, value]) => (
                      <div
                        key={label}
                        className="grid grid-cols-[68px_minmax(0,1fr)_28px] items-center gap-3 text-sm text-ap-muted"
                      >
                        <span>{label}</span>
                        <span className="clay-track-dark block h-1.5">
                          <span
                            className="block h-full rounded-full bg-ap-accent"
                            style={{ width: `${value}%` }}
                          />
                        </span>
                        <strong className="text-right font-semibold tabular-nums text-ap-ink">
                          {value}
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>
              </Motion.article>

              {/* Researcher */}
              <Motion.article
                className="venom-card clay clay-interactive flex flex-col gap-5 p-[clamp(20px,2.4vw,28px)]"
                {...reveal(0.06, 0.2)}
              >
                <div className="flex items-center justify-between">
                  <span className="clay-icon inline-flex h-11 w-11 items-center justify-center text-ap-blue">
                    <BookOpen size={18} />
                  </span>
                  <span className="text-sm font-medium text-ap-muted">Research</span>
                </div>
                <div>
                  <h3 className="m-0 font-display text-xl font-semibold leading-tight tracking-[-0.025em]">
                    Evidence Researcher
                  </h3>
                  <p className="mt-2 max-w-[40ch] text-ap-body leading-[1.55] text-ap-ink-soft">
                    Brings credible sources to both sides so you never argue from
                    an empty position.
                  </p>
                </div>
                <div className="mt-auto flex flex-wrap items-center gap-2">
                  {['Peer-reviewed', 'Primary sources', 'Cross-checked'].map((chip) => (
                    <span
                      key={chip}
                      className="clay-pill inline-flex h-7 items-center px-3 text-[12px] font-medium text-ap-ink-soft"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </Motion.article>

              {/* Socratic */}
              <Motion.article
                className="venom-card clay clay-interactive flex flex-col gap-5 p-[clamp(20px,2.4vw,28px)]"
                {...reveal(0.12, 0.2)}
              >
                <div className="flex items-center justify-between">
                  <span className="clay-icon inline-flex h-11 w-11 items-center justify-center text-ap-gold">
                    <HelpCircle size={18} />
                  </span>
                  <span className="text-sm font-medium text-ap-muted">Depth</span>
                </div>
                <blockquote className="m-0 font-display text-[clamp(1.35rem,1.9vw,1.7rem)] font-medium leading-[1.2] tracking-[-0.02em] text-ap-ink">
                  “What would change your mind?”
                </blockquote>
                <p className="m-0 text-ap-body leading-[1.55] text-ap-ink-soft">
                  Asks the uncomfortable questions that expose assumptions you
                  did not know you held.
                </p>
              </Motion.article>

              {/* Devil's Advocate — wide */}
              <Motion.article
                className="venom-card clay clay-interactive flex flex-col gap-5 p-[clamp(22px,3vw,34px)] md:col-span-2"
                {...reveal(0.16, 0.2)}
              >
                <div className="flex items-center justify-between">
                  <span className="clay-icon inline-flex h-11 w-11 items-center justify-center text-ap-peach">
                    <Flame size={18} />
                  </span>
                  <span className="text-sm font-medium text-ap-muted">Pressure</span>
                </div>
                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:items-end">
                  <div>
                    <h3 className="m-0 font-display text-xl font-semibold leading-tight tracking-[-0.025em]">
                      Devil&apos;s Advocate
                    </h3>
                    <p className="mt-2 max-w-[44ch] text-ap-body leading-[1.55] text-ap-ink-soft">
                      Builds the strongest possible case against you. No straw
                      men, no easy wins.
                    </p>
                  </div>
                  <div className="clay-inset-dark px-4 py-3.5 text-sm leading-relaxed text-ap-panel-ink">
                    <span className="font-semibold text-ap-peach">Counter:</span>{' '}
                    You claim automation destroys jobs, but your evidence covers
                    only manufacturing.
                  </div>
                </div>
              </Motion.article>
            </div>
          </div>
        </section>

        {/* ── Inside a round ─────────────────────────────────────── */}
        <section
          id="inside"
          className="scroll-mt-[88px] py-[clamp(72px,11vh,132px)]"
        >
          <div className={CONTAINER}>
            <div className="mb-[clamp(32px,4vw,52px)] grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-end">
              <Motion.h2
                className="m-0 font-display text-ap-head font-semibold leading-[0.95] tracking-[-0.035em]"
                {...reveal()}
              >
                Inside a round.
              </Motion.h2>
              <Motion.p
                className="m-0 max-w-[40ch] text-ap-lead leading-[1.5] text-ap-ink-soft max-lg:max-w-[56ch]"
                {...reveal(0.08)}
              >
                Every turn leaves a trace: the question, the weak claim, the
                score. Nothing is hidden.
              </Motion.p>
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
              <Motion.div
                className="clay-lg flex flex-col gap-4 p-[clamp(18px,2.6vw,30px)]"
                {...reveal(0, 0.2)}
              >
                <div className="flex items-center justify-between gap-3 text-sm text-ap-muted">
                  <span className="inline-flex items-center gap-2 font-semibold text-ap-ink">
                    <span className="venom-eye h-6 w-6 rounded-full" aria-hidden="true" />
                    Socratic Questioner
                  </span>
                  <span>Round 2 of 5</span>
                </div>

                <div className="flex items-start gap-3">
                  <div className="venom-eye mt-0.5 h-8 w-8 shrink-0 rounded-[10px]" aria-hidden="true" />
                  <p className="clay-sm max-w-[42ch] px-4 py-3 text-[15px] leading-relaxed text-ap-ink-soft">
                    “If a machine can imitate the argument, what is left that
                    only a human can defend?”
                  </p>
                </div>

                <div className="flex items-start justify-end gap-3">
                  <p className="clay-panel-sm max-w-[34ch] px-4 py-3 text-[15px] leading-relaxed text-ap-panel-ink">
                    The lived stake. A machine can copy the words, not the
                    consequence of being wrong.
                  </p>
                  <div className="clay-sm mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center text-[10px] font-bold tracking-[0.08em] text-ap-muted">
                    U
                  </div>
                </div>

                <div className="mt-1 flex items-center gap-2 rounded-full border border-ap-line/70 px-4 py-2.5 text-sm text-ap-muted">
                  <span className="venom-eye h-4 w-4 rounded-full" aria-hidden="true" />
                  Your turn — keep the pressure on.
                </div>
              </Motion.div>

              <Motion.div
                className="clay-lg flex flex-col gap-5 p-[clamp(20px,2.6vw,30px)]"
                {...reveal(0.1, 0.2)}
              >
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-[clamp(3rem,6vw,4rem)] font-semibold leading-none tracking-[-0.04em] text-ap-ink">
                    6.7
                  </span>
                  <span className="text-sm text-ap-muted">out of 10</span>
                </div>
                <div className="flex flex-col gap-3">
                  {SCORE_ROWS.map(([label, value]) => (
                    <div
                      key={label}
                      className="grid grid-cols-[72px_minmax(0,1fr)_28px] items-center gap-3 text-sm text-ap-muted"
                    >
                      <span>{label}</span>
                      <span className="clay-track-dark block h-2">
                        <span
                          className="block h-full rounded-full bg-ap-accent"
                          style={{ width: `${value}%` }}
                        />
                      </span>
                      <strong className="text-right font-semibold tabular-nums text-ap-ink">
                        {value / 10}
                      </strong>
                    </div>
                  ))}
                </div>
                <p className="mt-auto rounded-ap-sm border border-ap-peach/25 bg-ap-peach/10 px-3.5 py-3 text-sm leading-relaxed text-ap-peach">
                  Weakest link: evidence for the 2040 claim.
                </p>
              </Motion.div>
            </div>
          </div>
        </section>

        {/* ── How it works ───────────────────────────────────────── */}
        <section id="how" className="scroll-mt-[88px] pb-[clamp(72px,11vh,132px)]">
          <div className={CONTAINER}>
            <div className="clay-lg relative overflow-hidden p-[clamp(24px,4vw,56px)]">
              <div
                className="pointer-events-none absolute -left-16 -top-24 h-72 w-72 rounded-full"
                aria-hidden="true"
                style={{
                  background:
                    'radial-gradient(circle, rgba(220, 222, 216, 0.10), transparent 70%)',
                }}
              />
              <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:items-end">
                <Motion.h2
                  className="m-0 max-w-[16ch] font-display text-ap-head font-semibold leading-[0.95] tracking-[-0.035em]"
                  {...reveal()}
                >
                  From motion to verdict.
                </Motion.h2>
                <Motion.p
                  className="m-0 max-w-[38ch] text-ap-lead leading-[1.5] text-ap-ink-soft lg:justify-self-end"
                  {...reveal(0.08)}
                >
                  No setup, no account, no ceremony. Name the motion, argue the
                  rounds, and read exactly what broke.
                </Motion.p>
              </div>

              <ol className="relative mt-[clamp(36px,5vw,64px)] grid list-none gap-8 p-0 md:grid-cols-3">
                <div
                  className="pointer-events-none absolute left-0 right-0 top-6 hidden h-px bg-gradient-to-r from-transparent via-ap-accent/45 to-transparent md:block"
                  aria-hidden="true"
                />
                {STEPS.map((step, i) => (
                  <Motion.li
                    key={step.title}
                    className="relative"
                    {...reveal(i * 0.08, 0.35)}
                  >
                    <span className="relative z-10 mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-ap-accent/40 bg-ap-bg font-display text-lg font-semibold tabular-nums text-ap-accent shadow-[0_0_24px_rgba(220,222,216,0.22)]">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <h3 className="mb-2 mt-0 font-display text-xl font-semibold leading-tight tracking-[-0.02em] text-ap-ink">
                      {step.title}
                    </h3>
                    <p className="m-0 max-w-[32ch] text-ap-body leading-[1.55] text-ap-ink-soft">
                      {step.text}
                    </p>
                  </Motion.li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* ── Final CTA ──────────────────────────────────────────── */}
        <section className="pb-[clamp(72px,11vh,132px)]">
          <div className={CONTAINER}>
            <div className="clay-lg venom-card relative overflow-hidden p-[clamp(28px,5vw,64px)]">
              <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-end">
                <Motion.h2
                  className="m-0 max-w-[12ch] font-display text-ap-display font-semibold leading-[0.9] tracking-[-0.04em] text-ap-ink"
                  {...reveal()}
                >
                  Ready to argue?
                </Motion.h2>
                <Motion.div {...reveal(0.08)}>
                  <p className="mb-7 mt-0 max-w-[40ch] text-ap-lead leading-[1.5] text-ap-ink-soft">
                    Pick a motion, choose your intensity, and find out where your
                    argument actually holds up.
                  </p>
                  <div className="flex flex-wrap gap-3 max-[520px]:flex-col max-[520px]:items-stretch">
                    <VenomButton
                      onClick={focusArena}
                      className="h-[52px] px-6 text-ap-body"
                    >
                      Enter the arena
                      <ArrowRight size={17} />
                    </VenomButton>
                    <VenomButton
                      variant="ghost"
                      onClick={() => setIsSidebarOpen(true)}
                      className="h-[52px] px-6 text-ap-body"
                    >
                      Review past debates
                    </VenomButton>
                  </div>
                </Motion.div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-ap-line/70">
        <div className={`${CONTAINER} pb-8 pt-[clamp(48px,7vw,80px)]`}>
          <div className="flex flex-wrap items-start justify-between gap-10 pb-[clamp(44px,6vw,64px)] max-[760px]:flex-col max-[760px]:gap-6">
            <div className="flex flex-wrap gap-x-7 gap-y-2.5">
              {NAV_LINKS.map(([label, href]) => (
                <a
                  key={href}
                  href={href}
                  className="p-0 text-ap-body font-medium text-ap-muted no-underline transition-colors hover:text-ap-ink"
                >
                  {label}
                </a>
              ))}
              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                className="cursor-pointer border-0 bg-transparent p-0 text-ap-body font-medium text-ap-muted transition-colors hover:text-ap-ink"
              >
                History
              </button>
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="cursor-pointer border-0 bg-transparent p-0 text-ap-body font-medium text-ap-muted transition-colors hover:text-ap-ink"
              >
                Profile
              </button>
            </div>
            <p className="m-0 max-w-[32ch] text-ap-body leading-[1.55] text-ap-muted">
              An AI sparring partner for anyone who has to make an argument count.
            </p>
          </div>

          <Motion.p
            className="m-0 flex items-end gap-[0.06em] whitespace-nowrap font-display text-[clamp(3.4rem,12.5vw,11rem)] font-semibold leading-[0.76] tracking-[-0.045em] text-ap-ink"
            aria-label="DebateAI"
            {...reveal()}
          >
            DebateAI
            <span
              className="mb-[0.08em] h-[0.12em] w-[0.12em] flex-none rounded-[0.03em] bg-ap-accent"
              aria-hidden="true"
            />
          </Motion.p>

          <div className="mt-[clamp(28px,4vw,48px)] flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm leading-normal text-ap-muted">
            <span>© {new Date().getFullYear()} DebateAI</span>
            <span>Built for sharper arguments.</span>
          </div>
        </div>
      </footer>

      <PreviousDebatesSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onSelectDebate={handleSelectDebate}
      />

      <NameSetupModal
        isOpen={showNameModal}
        onComplete={(name) => {
          setUsername(name);
          setShowNameModal(false);
        }}
        onClose={() => setShowNameModal(false)}
      />
    </div>
  );
}

export default Landing;
