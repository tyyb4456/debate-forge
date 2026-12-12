// debate-ui/src/pages/Debate.jsx

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { debateService, DebateStream } from '../services/debateService';
import { API_ROOT } from '../services/config';
import { scoreOf } from '../services/insights';
import { AGENTS, SPECIALISTS } from '../specialists';
import SceneCanvas from '../three/SceneCanvas';
import Dialog from '../components/Dialog';
import Logo from '../components/Logo';
import MarkdownMessage from '../components/MarkdownMessage';
import TurnInsights from '../components/TurnInsights';
import PreviousDebatesSidebar from '../components/PreviousDebatesSidebar';

const loadStack = () => import('../three/TurnStack');

const STARTERS = [
  'Here is my opening case: ',
  'Start with the strongest argument against me.',
  'What would I have to prove to win this?',
];

const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Memoized so only the streaming message re-renders per update.
const Message = memo(function Message({ msg }) {
  if (msg.role === 'user')
    return (
      <div className="ml-auto w-fit max-w-[min(56ch,88%)] rounded-lg bg-butter px-5 py-3.5">
        <p className="sr-only">You said:</p>
        <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{msg.content}</p>
      </div>
    );

  return (
    <div>
      <p className="sr-only">The panel replied:</p>
      {msg.content && <MarkdownMessage content={msg.content} />}
      {msg.insights && <TurnInsights insights={msg.insights} />}
    </div>
  );
});

/** The four specialists; a filled block means that one spoke on this turn. */
function PanelStatus({ spoke, isLoading, hasTurns }) {
  return (
    <div>
      <h2 className="text-lg">
        {isLoading ? 'Testing your argument' : hasTurns ? 'Who spoke last turn' : 'Your panel'}
      </h2>
      <ul className="mt-3 grid gap-2">
        {AGENTS.map((agent) => {
          const active = spoke.includes(agent) || (!hasTurns && !isLoading);
          return (
            <li
              key={agent}
              className={`flex items-center gap-3 ${active ? '' : 'text-baize-soft'}`}
            >
              <span
                className="h-4 w-4 rounded-[3px] border-2"
                style={{
                  borderColor: SPECIALISTS[agent].color,
                  backgroundColor: active ? SPECIALISTS[agent].color : 'transparent',
                }}
                aria-hidden="true"
              />
              {SPECIALISTS[agent].name}
              {hasTurns && !active && !isLoading && <span className="sr-only"> (did not speak)</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const FRESH_INSIGHTS = {
  analyzer: null,
  researcher: null,
  socratic_questioner: null,
  devils_advocate: null,
};

function DebateSession({ sessionId }) {
  const location = useLocation();
  const navigate = useNavigate();

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [currentStream, setCurrentStream] = useState(null);
  const [reported, setReported] = useState([]);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [notice, setNotice] = useState('');
  const [sessionMeta, setSessionMeta] = useState({});

  const pendingInsightsRef = useRef(FRESH_INSIGHTS);
  const inputRef = useRef(null);
  const scrollRef = useRef(null);
  const autoScrollRef = useRef(true);

  const topic = location.state?.topic || sessionMeta.topic || 'Your debate';
  const difficulty =
    location.state?.difficulty || sessionMeta.difficulty || 'standard';

  const closeFeedback = () => {
    setFeedback(null);
    navigate('/');
  };

  const replies = useMemo(
    () => messages.filter((m) => m.role === 'assistant'),
    [messages]
  );
  const finished = isLoading ? replies.slice(0, -1) : replies;
  // A string key keeps the 3D from updating on every streamed word.
  const scoreKey = JSON.stringify(finished.map((m) => scoreOf(m.insights)));
  const scores = useMemo(() => JSON.parse(scoreKey), [scoreKey]);
  const scored = scores.filter((s) => s !== null);
  const average = scored.length
    ? scored.reduce((a, b) => a + b, 0) / scored.length
    : null;
  const lastInsights = finished[finished.length - 1]?.insights;
  const spoke = isLoading
    ? reported
    : AGENTS.filter((agent) => lastInsights?.[agent]);

  const scrollToTurn = useCallback((index) => {
    scrollRef.current
      ?.querySelector(`[data-turn="${index}"]`)
      ?.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      });
  }, []);

  const sceneProps = useMemo(
    () => ({ scores, pending: isLoading, onSelect: scrollToTurn }),
    [scores, isLoading, scrollToTurn]
  );

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    autoScrollRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  // On a new message and when a reply finishes, never on every streamed token.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !autoScrollRef.current) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [messages.length, isLoading]);

  // Grow the box with the argument, up to its max-height.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [input]);

  useEffect(() => {
    const loadPreviousMessages = async () => {
      try {
        const res = await fetch(`${API_ROOT}/user/debate/${sessionId}/turns`);
        if (!res.ok) throw new Error(`${res.status}`);
        const data = await res.json();
        if (data.topic) {
          setSessionMeta({
            topic: data.topic,
            difficulty: data.difficulty || 'standard',
          });
        }
        setMessages(
          (data.turns || []).flatMap((t) => [
            { role: 'user', content: t.user_input },
            {
              role: 'assistant',
              content: t.ai_response,
              insights: {
                analyzer: t.analyzer_output || null,
                researcher: t.research_output || null,
                socratic_questioner: t.socratic_output || null,
                devils_advocate: t.advocate_output || null,
              },
            },
          ])
        );
      } catch (error) {
        console.error(error);
        setNotice('Earlier turns could not be loaded. Check that the server is running, then reload.');
      } finally {
        setLoadingHistory(false);
      }
    };

    loadPreviousMessages();
  }, [sessionId]);

  const handleSendMessage = async () => {
    if (!input.trim() || isLoading) return;
    setNotice('');
    setMessages((p) => [...p, { role: 'user', content: input }]);
    const userInput = input;
    setInput('');
    setIsLoading(true);
    setReported([]);
    autoScrollRef.current = true;
    pendingInsightsRef.current = {
      analyzer: null,
      researcher: null,
      socratic_questioner: null,
      devils_advocate: null,
    };
    const idx = messages.length + 1;
    setMessages((p) => [...p, { role: 'assistant', content: '', insights: null }]);

    // Batch streamed tokens into ~one React update per animation frame.
    let tokenBuffer = '';
    let rafId = null;

    const flushTokens = () => {
      rafId = null;
      if (!tokenBuffer) return;
      const chunk = tokenBuffer;
      tokenBuffer = '';
      setMessages((p) => {
        const n = [...p];
        if (n[idx]) n[idx] = { ...n[idx], content: n[idx].content + chunk };
        return n;
      });
      const el = scrollRef.current;
      if (el && autoScrollRef.current) el.scrollTop = el.scrollHeight;
    };

    const scheduleFlush = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(flushTokens);
    };

    const cancelFlush = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    try {
      const stream = new DebateStream(sessionId, userInput, {
        onToken: (token) => {
          tokenBuffer += token;
          scheduleFlush();
        },
        onAgentOutput: (agent, output) => {
          pendingInsightsRef.current = { ...pendingInsightsRef.current, [agent]: output };
          setReported((p) => (p.includes(agent) ? p : [...p, agent]));
        },
        onComplete: (data) => {
          cancelFlush();
          flushTokens();
          setIsLoading(false);
          const fi = { ...pendingInsightsRef.current };
          setMessages((p) => {
            const n = [...p];
            if (n[idx]) n[idx] = { ...n[idx], insights: fi };
            return n;
          });
          restoreFormatting(idx);
          if (data.debate_ended && data.growth_feedback) setFeedback(data.growth_feedback);
        },
        onError: (err) => {
          console.error(err);
          cancelFlush();
          tokenBuffer = '';
          handleFallback(userInput, idx);
        },
      });
      setCurrentStream(stream);
    } catch {
      setIsLoading(false);
    }
  };

  // Tokens stream as single words, which loses paragraphs and lists. The saved
  // turn still has them, so swap it in once the reply is complete.
  const restoreFormatting = async (idx) => {
    try {
      const res = await fetch(`${API_ROOT}/user/debate/${sessionId}/turns`);
      const saved = (await res.json()).turns?.[(idx - 1) / 2]?.ai_response;
      if (!saved) return;
      setMessages((p) =>
        p.map((m, i) => (i === idx && m.role === 'assistant' ? { ...m, content: saved } : m))
      );
      requestAnimationFrame(() => {
        const el = scrollRef.current;
        if (el && autoScrollRef.current) el.scrollTop = el.scrollHeight;
      });
    } catch {
      // The streamed text is complete, just less neatly laid out.
    }
  };

  const handleFallback = async (userInput, idx) => {
    try {
      const res = await debateService.sendMessage(sessionId, userInput);
      setMessages((p) => {
        const n = [...p];
        n[idx] = { role: 'assistant', content: res.ai_response, insights: null };
        return n;
      });
      if (res.debate_ended && res.growth_feedback) setFeedback(res.growth_feedback);
    } catch {
      // Take the unanswered turn back out, and return the text to the box.
      setMessages((p) => p.slice(0, idx - 1));
      setInput(userInput);
      setNotice('Your argument was not sent. Check that the server is running, then try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const doEndDebate = async () => {
    setConfirmEnd(false);
    try {
      await debateService.endDebate(sessionId);
      navigate('/');
    } catch {
      setNotice('The debate is still open because the server did not respond. Try again.');
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  useEffect(() => {
    return () => {
      if (currentStream) currentStream.close();
    };
  }, [currentStream]);

  const applyStarter = (text) => {
    setInput(text);
    inputRef.current?.focus();
  };

  const isWaiting = isLoading && messages[messages.length - 1]?.content === '';
  const turnNumber = Math.max(1, Math.ceil(messages.length / 2) + (isLoading ? 0 : 1));

  return (
    <div className="grid h-svh lg:grid-cols-[minmax(20rem,27rem)_1fr]">
      <aside
        className="relative hidden min-h-0 flex-col bg-baize text-chalk lg:flex"
        aria-label="Your argument so far"
      >
        <div className="absolute left-7 top-6 z-10">
          <Logo />
        </div>
        <div className="relative min-h-0 flex-1">
          <SceneCanvas load={loadStack} sceneProps={sceneProps} className="fade-bottom h-full w-full" />
        </div>
        <div className="grid gap-6 px-7 pb-7">
          {average === null ? (
            <p className="text-baize-soft">
              Each turn adds a block here. The stronger your argument, the wider the block.
            </p>
          ) : (
            <p>
              <span className="font-display text-4xl font-extrabold tabular-nums">
                {average.toFixed(1)}
              </span>{' '}
              average over {scored.length} {scored.length === 1 ? 'turn' : 'turns'}
              <span className="mt-1 block text-baize-soft">
                Wider is stronger, red is below 5. Click a block to find its turn.
              </span>
            </p>
          )}
          <PanelStatus spoke={spoke} isLoading={isLoading} hasTurns={finished.length > 0} />
        </div>
      </aside>

      <div className="flex h-svh min-w-0 flex-col bg-chalk">
        <header className="flex shrink-0 items-center gap-4 border-b border-chalk-line px-5 py-3 sm:px-8 lg:py-5">
          <span className="lg:hidden">
            <Logo markOnly />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="line-clamp-2 text-lg sm:text-2xl" title={topic}>
              {topic}
            </h1>
            <p className="text-base text-ink-soft">
              Turn {turnNumber}, {difficulty} difficulty
            </p>
          </div>
          <button
            type="button"
            className="link hidden shrink-0 sm:block"
            onClick={() => setIsHistoryOpen(true)}
          >
            Past debates
          </button>
          <button
            type="button"
            className="link shrink-0 text-brick-deep"
            onClick={() => setConfirmEnd(true)}
          >
            End debate
          </button>
        </header>

        <p className="sr-only" role="status">
          {isLoading ? 'The panel is testing your argument' : ''}
        </p>

        <main
          ref={scrollRef}
          onScroll={handleScroll}
          className="min-h-0 flex-1 overflow-y-auto"
        >
          <div className="mx-auto flex min-h-full w-full max-w-[52rem] flex-col px-5 py-8 sm:px-8">
            {loadingHistory ? (
              <p className="m-auto text-ink-soft" role="status">
                Loading your debate…
              </p>
            ) : messages.length === 0 ? (
              <div className="my-auto">
                <h2 className="max-w-[14ch] text-[clamp(2rem,1.3rem+2.6vw,3.2rem)]">
                  Make your opening case
                </h2>
                <p className="mt-4 max-w-[50ch] text-lg text-ink-soft">
                  Say whether you are for or against, and give your best reason. The panel
                  takes it from there.
                </p>
                <ul className="mt-6 grid justify-items-start gap-1">
                  {STARTERS.map((starter) => (
                    <li key={starter}>
                      <button
                        type="button"
                        className="link py-1.5 text-left"
                        onClick={() => applyStarter(starter)}
                      >
                        {starter}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="grid gap-9">
                {messages.map((msg, index) => (
                  <div
                    key={index}
                    className="min-w-0 scroll-mt-6"
                    data-turn={msg.role === 'user' ? index / 2 : undefined}
                  >
                    <Message msg={msg} />
                  </div>
                ))}
                {isWaiting && (
                  <div className="-mt-9 flex items-center gap-3 text-ink-soft">
                    <span className="flex gap-1" aria-hidden="true">
                      {AGENTS.map((agent, i) => (
                        <span
                          key={agent}
                          className="is-working h-4 w-4 rounded-[3px]"
                          style={{
                            backgroundColor: SPECIALISTS[agent].color,
                            animationDelay: `${i * 0.1}s`,
                          }}
                        />
                      ))}
                    </span>
                    {reported.length > 0
                      ? `${SPECIALISTS[reported[reported.length - 1]]?.name} has reported back`
                      : 'The panel is testing your argument'}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>

        <div className="shrink-0 px-5 pb-5 pt-2 sm:px-8">
          <form
            className="mx-auto max-w-[48rem]"
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
          >
            {notice && (
              <p role="alert" className="mb-3 font-bold text-brick-deep">
                {notice}
              </p>
            )}
            <div className="flex items-end gap-3">
              <label htmlFor="argument" className="sr-only">
                Your argument
              </label>
              <textarea
                ref={inputRef}
                id="argument"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Write your argument"
                disabled={isLoading}
                rows={1}
                className="field mb-[5px] max-h-[11rem] flex-1 resize-none disabled:opacity-60"
              />
              <button
                type="submit"
                className="btn min-h-[3.25rem]"
                disabled={isLoading || !input.trim()}
              >
                Send
              </button>
            </div>
            <p className="mt-1.5 text-base text-ink-soft max-sm:hidden">
              Enter sends. Shift and Enter starts a new line.
            </p>
          </form>
        </div>
      </div>

      <PreviousDebatesSidebar
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
      />

      <Dialog
        isOpen={Boolean(feedback)}
        onClose={closeFeedback}
        labelledBy="feedback-title"
        maxWidth="38rem"
      >
        {feedback && (
          <>
            <h2 id="feedback-title" className="text-3xl sm:text-4xl">
              {feedback.session_summary?.overall_performance
                ? `A ${feedback.session_summary.overall_performance} debate`
                : 'Debate finished'}
            </h2>
            {feedback.what_went_well?.length > 0 && (
              <section className="mt-7">
                <h3 className="text-xl">What held up</h3>
                <ul className="mt-2 grid list-disc gap-1.5 pl-5">
                  {feedback.what_went_well.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </section>
            )}
            {feedback.areas_for_improvement?.length > 0 && (
              <section className="mt-7">
                <h3 className="text-xl">What to work on</h3>
                <ul className="mt-2 grid gap-3">
                  {feedback.areas_for_improvement.map((a, i) => (
                    <li key={i}>
                      {a.area && <strong>{a.area}. </strong>}
                      {a.suggestion || a.issue || String(a)}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <button type="button" className="btn mt-8" onClick={closeFeedback}>
              Go to the home page
            </button>
          </>
        )}
      </Dialog>

      <Dialog
        isOpen={confirmEnd}
        onClose={() => setConfirmEnd(false)}
        labelledBy="confirm-end-title"
        maxWidth="27rem"
      >
        <h2 id="confirm-end-title" className="text-2xl">
          End this debate?
        </h2>
        <p className="mt-3 text-ink-soft">
          It moves to your past debates with its final score.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" className="btn btn-brick" onClick={doEndDebate}>
            End debate
          </button>
          <button
            type="button"
            className="btn btn-chalk"
            onClick={() => setConfirmEnd(false)}
          >
            Keep debating
          </button>
        </div>
      </Dialog>
    </div>
  );
}

// Keyed, so opening another debate starts from clean state.
export default function Debate() {
  const { sessionId } = useParams();
  return <DebateSession key={sessionId} sessionId={sessionId} />;
}
