// debate-ui/src/pages/Landing.jsx

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { debateService } from '../services/debateService';
import { DUMMY_USER_ID } from '../services/config';
import { request } from '../services/api';
import { SPECIALISTS } from '../specialists';
import SceneCanvas from '../three/SceneCanvas';
import Logo from '../components/Logo';
import ScoreBars from '../components/ScoreBars';
import PreviousDebatesSidebar from '../components/PreviousDebatesSidebar';
import NameSetupModal from '../components/NameSetupModal';

const loadTower = () => import('../three/TowerScene');

const DIFFICULTIES = [
  { id: 'casual', label: 'Casual' },
  { id: 'standard', label: 'Standard' },
  { id: 'expert', label: 'Expert' },
];

const EXAMPLE = 'Cities should ban private cars';

const SUGGESTIONS = ['University should be free', 'AI art is real art'];

// What each specialist does to the tower, and to a real case.
const TESTS = [
  {
    agent: 'analyzer',
    title: 'Finds the weak joint',
    text: 'scores your logic, evidence, clarity and nuance out of ten, and names the fallacy when there is one.',
    sample: 'Everyone you know driving less is your circle, not a trend.',
  },
  {
    agent: 'researcher',
    title: 'Loads it with evidence',
    text: 'searches the web for sources on both sides, then shows you whether your claim can carry what they say.',
    sample: 'Two studies back you on air quality. One disagrees on commute times.',
  },
  {
    agent: 'socratic_questioner',
    title: 'Pulls out an assumption',
    text: 'asks about the thing you never said out loud but were leaning on the whole time.',
    sample: 'How does a night-shift nurse get home after the last bus?',
  },
  {
    agent: 'devils_advocate',
    title: 'Swings the other side at you',
    text: 'argues the strongest opposing case it can build. No straw men, so a win against it counts.',
    sample: 'Cities that priced cars out got cleaner air without banning anyone.',
  },
];

// Set once someone closes the name prompt, so it does not ask on every visit.
const NAME_ASKED = 'debateai.nameAsked';

const SAMPLE_SCORES = {
  logic_score: 7.2,
  evidence_score: 4.1,
  clarity_score: 8.4,
  nuance_score: 6.0,
};

function Landing() {
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState('standard');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [showNameModal, setShowNameModal] = useState(false);
  const [stage, setStage] = useState('hero');
  const [disturbed, setDisturbed] = useState(false);
  const [restackKey, setRestackKey] = useState(0);
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const storyRef = useRef(null);

  useEffect(() => {
    if (localStorage.getItem(NAME_ASKED)) return;
    const checkUser = async () => {
      try {
        const res = await request(`/user/${DUMMY_USER_ID}/profile`);
        const data = await res.json();
        if (!data.user.username) setShowNameModal(true);
      } catch {
        // Backend not ready yet; the page is still usable.
      }
    };
    checkUser();
  }, []);

  // The panel crossing the middle of the screen decides which test runs.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const current = entries.find((e) => e.isIntersecting);
        if (current) setStage(current.target.dataset.stage);
      },
      { rootMargin: '-60% 0px -39% 0px' }
    );
    storyRef.current
      .querySelectorAll('[data-stage]')
      .forEach((panel) => observer.observe(panel));
    return () => observer.disconnect();
  }, []);

  const onDisturbed = useCallback((value) => setDisturbed(value), []);
  const claim = topic.trim() || EXAMPLE;
  const sceneProps = useMemo(
    () => ({ claim, stage, restackKey, onDisturbed }),
    [claim, stage, restackKey, onDisturbed]
  );

  const handleStartDebate = async (e) => {
    e.preventDefault();
    if (!topic.trim()) {
      setError('Type a motion first, or pick one of the examples.');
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
      setError('The debate did not start. Check that the server is running, then try again.');
    } finally {
      setLoading(false);
    }
  };

  const goToForm = () => {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
    inputRef.current?.focus({ preventScroll: true });
  };

  return (
    <div className="relative text-chalk">
      <header className="absolute inset-x-0 top-0 z-10">
        <nav className="shell flex h-16 items-center justify-between gap-4 lg:h-20" aria-label="Main">
          <Logo />
          <div className="flex items-center gap-5 sm:gap-7">
            <button type="button" className="link" onClick={() => setIsSidebarOpen(true)}>
              Past debates
            </button>
            <Link to="/profile" className="link">
              Profile
            </Link>
          </div>
        </nav>
      </header>

      <main>
        <div className="story" ref={storyRef}>
          <div className="story-scene">
            <SceneCanvas load={loadTower} sceneProps={sceneProps} className="h-full w-full" />
            <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center lg:bottom-8 lg:left-1/2">
              {disturbed ? (
                <button
                  type="button"
                  className="btn btn-chalk btn-small pointer-events-auto"
                  onClick={() => setRestackKey((k) => k + 1)}
                >
                  Stack it again
                </button>
              ) : (
                stage === 'hero' && (
                  <p className="hidden text-baize-soft lg:block">
                    Click a block to knock it out of the argument.
                  </p>
                )
              )}
            </div>
          </div>

          <div className="story-copy shell">
            <section className="story-panel" data-stage="hero">
              <h1 className="text-[clamp(2.5rem,1.3rem+4.4vw,4.6rem)] lg:text-[min(4.6rem,10svh)] leading-[1.02]">
                Will your argument hold up?
              </h1>
              <p className="mt-5 max-w-[40ch] text-lg text-baize-soft lg:text-xl">
                Name a motion and make your case. Four AI specialists test it, and you see
                which part gives way.
              </p>

              <form onSubmit={handleStartDebate} className="mt-8" noValidate>
                <label htmlFor="motion" className="mb-1.5 block font-bold">
                  Your motion
                </label>
                <input
                  ref={inputRef}
                  id="motion"
                  className="field"
                  value={topic}
                  onChange={(e) => {
                    setTopic(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={EXAMPLE}
                  autoComplete="off"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'motion-error' : undefined}
                />
                {error && (
                  <p id="motion-error" role="alert" className="mt-2 font-bold text-butter">
                    {error}
                  </p>
                )}

                <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-base">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="link py-1 font-normal text-baize-soft hover:text-chalk"
                      onClick={() => {
                        setTopic(s);
                        setError('');
                      }}
                    >
                      {s}
                    </button>
                  ))}
                </p>

                <div className="mt-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-5">
                  <fieldset>
                    <legend className="mb-1.5 font-bold">Difficulty</legend>
                    <div className="flex rounded-lg bg-baize-deep p-1">
                      {DIFFICULTIES.map(({ id, label }) => (
                        <label
                          key={id}
                          className="cursor-pointer rounded-md px-3.5 py-2 has-checked:bg-chalk has-checked:font-bold has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-butter"
                        >
                          <input
                            type="radio"
                            name="difficulty"
                            value={id}
                            checked={difficulty === id}
                            onChange={() => setDifficulty(id)}
                            className="sr-only"
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <button type="submit" className="btn max-sm:w-full" disabled={loading}>
                    {loading ? 'Starting…' : 'Start debate'}
                  </button>
                </div>
              </form>
            </section>

            {TESTS.map(({ agent, title, text, sample }) => {
              const { name, color, bubble } = SPECIALISTS[agent];
              return (
                <section key={agent} className="story-panel story-test" data-stage={agent}>
                  <h2 className="text-[clamp(2rem,1.2rem+2.8vw,3.4rem)]">{title}</h2>
                  <p className="mt-5 text-lg lg:text-xl">
                    The{' '}
                    <strong>{name}</strong> {text}
                  </p>
                  <blockquote
                    className={`mt-7 w-fit rounded-lg px-5 py-4 text-lg ${
                      agent === 'devils_advocate' ? 'text-white' : 'text-ink'
                    }`}
                    style={{ backgroundColor: bubble ?? color }}
                  >
                    {sample}
                  </blockquote>
                </section>
              );
            })}
          </div>
        </div>

        <section className="relative z-[3] bg-chalk py-[clamp(4rem,10vh,7rem)] text-ink">
          <div className="shell">
            <h2 className="max-w-[18ch] text-[clamp(2rem,1.2rem+2.8vw,3.4rem)]">
              Then you rebuild it, one turn at a time
            </h2>
            <p className="mt-5 max-w-[58ch] text-lg text-ink-soft">
              Here is one turn on “{EXAMPLE}”. You write, the specialists answer, and the turn
              is scored before you go again.
            </p>

            <div className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-[1.35fr_1fr]">
              <div className="grid content-start gap-8">
                <div className="ml-auto max-w-[46ch] rounded-lg bg-butter px-5 py-4">
                  <p className="font-bold">You</p>
                  <p>
                    Banning cars makes streets safer. Nobody I know even needs one any more.
                  </p>
                </div>
                <div className="max-w-[52ch]">
                  <p className="font-bold">The panel</p>
                  <p className="mt-1">
                    The safety point is strong, so lead with it. The second sentence hurts you:
                    it swaps a city for your friends. Who is still driving, and what would they
                    use instead?
                  </p>
                </div>
              </div>
              <div>
                <h3 className="text-xl">How that turn scored</h3>
                <div className="mt-4">
                  <ScoreBars strength={SAMPLE_SCORES} />
                </div>
                <p className="mt-5 text-ink-soft">
                  Evidence is the weak one, so that is what to fix in the next turn.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="relative z-[3] bg-butter py-[clamp(3.5rem,9vh,6rem)] text-ink">
          <div className="shell flex flex-wrap items-center justify-between gap-x-12 gap-y-8">
            <h2 className="max-w-[16ch] text-[clamp(2rem,1.2rem+2.8vw,3.4rem)]">
              Pick something you believe
            </h2>
            <button type="button" className="btn btn-chalk" onClick={goToForm}>
              Write your motion
            </button>
          </div>
        </section>
      </main>

      <footer className="relative z-[3] bg-baize-deep py-8">
        <div className="shell flex flex-wrap items-center justify-between gap-4">
          <Logo />
          <div className="flex items-center gap-5 sm:gap-7">
            <button type="button" className="link" onClick={() => setIsSidebarOpen(true)}>
              Past debates
            </button>
            <Link to="/profile" className="link">
              Profile
            </Link>
          </div>
        </div>
      </footer>

      <PreviousDebatesSidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      <NameSetupModal
        isOpen={showNameModal}
        onComplete={() => setShowNameModal(false)}
        onClose={() => {
          localStorage.setItem(NAME_ASKED, '1');
          setShowNameModal(false);
        }}
      />
    </div>
  );
}

export default Landing;
