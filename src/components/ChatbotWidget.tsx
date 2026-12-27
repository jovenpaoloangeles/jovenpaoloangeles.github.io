import {
  useState,
  useRef,
  useEffect,
  useCallback,
  lazy,
  Suspense,
  type ComponentProps,
} from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChatCircleDotsIcon, XIcon, PaperPlaneTiltIcon, TrashIcon, EnvelopeSimpleIcon, StopIcon, ArrowCounterClockwiseIcon } from '@/components/icons';
import { CHAT_ENDPOINT } from '@/lib/chat-config';
import { splitReply } from '@/lib/chat-reply';
import { CHAT_ANSWERS, instantAnswer } from '@/content/chat-answers';
import { followUps } from '@/lib/chat-followups';
import { countMessage, messagesLeft } from '@/lib/chat-allowance';
import { ChatContactForm } from './ChatContactForm';
import { ChatThinking } from './ChatThinking';

// Markdown pipeline is deferred to its own chunk so visitors who never open
// chat never download react-markdown + remark-gfm.
const LazyReactMarkdown = lazy(async () => {
  const [{ default: Markdown }, { default: gfm }] = await Promise.all([
    import('react-markdown'),
    import('remark-gfm'),
  ]);
  return {
    default: (props: ComponentProps<typeof Markdown>) => (
      <Markdown remarkPlugins={[gfm]} {...props} />
    ),
  };
});

const LazyChatCards = lazy(() => import('./ChatCards'));

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

const CHAT_HISTORY_KEY = 'portfolio_chat_history';

const HINT_KEY = 'portfolio_chat_hint_seen';
const HINT_DELAY_MS = 4000;
const HINT_SHOWN_MS = 10_000;

// Client-side mirror of the edge function's sanitizeHistory: history restored
// from localStorage is untrusted input, so filter hard. Keeps user history when
// fixable (synthesize id/timestamp) instead of dropping entries.
const MAX_RESTORED_HISTORY = 50;
const MAX_CONTENT_LENGTH = 2000;

function sanitizeRestoredHistory(raw: string): Message[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const entries = parsed.flatMap((m: unknown): Message[] => {
    if (m === null || typeof m !== 'object') return [];
    const entry = m as Partial<Omit<Message, 'timestamp'>> & { timestamp?: unknown };
    if (
      (entry.role !== 'user' && entry.role !== 'assistant') ||
      typeof entry.content !== 'string' ||
      entry.content.trim().length === 0
    ) {
      return [];
    }
    const restored = new Date(entry.timestamp as string);
    return [
      {
        id: typeof entry.id === 'string' && entry.id ? entry.id : crypto.randomUUID(),
        role: entry.role,
        content: entry.content.slice(0, MAX_CONTENT_LENGTH),
        timestamp: Number.isNaN(restored.getTime()) ? new Date() : restored,
      },
    ];
  });
  return entries.slice(-MAX_RESTORED_HISTORY);
}

// Request lifecycle — one request at a time:
//
//   idle ──send──▶ sending ──first token──▶ streaming ──done──▶ idle
//   error ─send─▶    │                          │
//                    ├───────── fail ───────────┼──────────▶ error
//                    └───────── stop ───────────┴──────────▶ idle
//
// `sending` shows "Thinking…"; `streaming` shows the reply growing instead.
// History is persisted in every state except `streaming`, so tokens don't
// re-serialize the whole history; leaving `streaming` persists the final text.
type ChatStatus =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'streaming' }
  | { kind: 'error'; message: string; canRetry: boolean };

/** An error where asking again right away cannot help. */
class LimitError extends Error {}

const chipClass =
  'rounded-full border border-border bg-muted px-3 py-1.5 text-xs text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const FALLBACK_REPLY = 'Sorry, I could not generate a response.';

export function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>(() => {
    if (typeof window === 'undefined') return [];
    const saved = localStorage.getItem(CHAT_HISTORY_KEY);
    return saved ? sanitizeRestoredHistory(saved) : [];
  });
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<ChatStatus>({ kind: 'idle' });
  const busy = status.kind === 'sending' || status.kind === 'streaming';

  // null shows the chat; a string shows the contact form, pre-filled with it.
  const [contactDraft, setContactDraft] = useState<string | null>(null);
  const requestRef = useRef<AbortController | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (status.kind === 'streaming') return;
    if (typeof window !== 'undefined') {
      localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(messages));
    }
  }, [messages, status.kind]);

  // Scroll to bottom when messages change, and when follow-ups appear below them
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, status.kind]);

  // One hint per visitor, and none for someone who already used the chat.
  const [showHint, setShowHint] = useState(false);
  useEffect(() => {
    if (localStorage.getItem(HINT_KEY) || localStorage.getItem(CHAT_HISTORY_KEY)?.includes('"role"')) return;
    const show = setTimeout(() => {
      setShowHint(true);
      localStorage.setItem(HINT_KEY, '1');
    }, HINT_DELAY_MS);
    const hide = setTimeout(() => setShowHint(false), HINT_DELAY_MS + HINT_SHOWN_MS);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, []);

  // The box grows with its text, up to its max-height.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    if (el.scrollHeight) el.style.height = `${el.scrollHeight + 2}px`; // + borders
  }, [input, isOpen, contactDraft]);

  // Focus input when chat opens
  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => inputRef.current?.focus(), 100);
    return () => clearTimeout(t);
  }, [isOpen]);

  const toggleChat = useCallback(() => {
    setIsOpen((prev) => !prev);
    setShowHint(false);
    localStorage.setItem(HINT_KEY, '1');
  }, []);

  const closeChat = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Below lg the panel covers the page, so make way for the tab a card opens.
  const handleOpenTab = useCallback(() => {
    if (!window.matchMedia('(min-width: 1024px)').matches) setIsOpen(false);
  }, []);

  const handleClearHistory = useCallback(() => {
    if (busy) return;
    setMessages([]);
    localStorage.removeItem(CHAT_HISTORY_KEY);
  }, [busy]);

  // Asks `question` after the messages in `prior`. Anything later is replaced.
  const ask = useCallback(async (question: string, prior: Message[]) => {
    if (!question.trim() || busy) return;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: question.trim(),
      timestamp: new Date(),
    };

    const prepared = instantAnswer(question);
    if (prepared) {
      setMessages([...prior, userMessage, { id: crypto.randomUUID(), role: 'assistant', content: prepared, timestamp: new Date() }]);
      setStatus({ kind: 'idle' });
      return;
    }

    setMessages([...prior, userMessage]);
    setStatus({ kind: 'sending' });
    countMessage();
    const request = (requestRef.current = new AbortController());

    // Build history in Gemini format (role: 'user' | 'model')
    const history = prior
      .filter((m) => m.content.trim())
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.content }],
      }));

    // The assistant bubble is created on the first token (sending → streaming),
    // so there is never an empty bubble to clean up on failure.
    let assistantId: string | null = null;
    const appendReply = (text: string) => {
      if (assistantId === null) {
        const id = (assistantId = crypto.randomUUID());
        setMessages((prev) => [...prev, { id, role: 'assistant', content: text, timestamp: new Date() }]);
        setStatus({ kind: 'streaming' });
        return;
      }
      const id = assistantId;
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, content: m.content + text } : m)));
    };

    try {
      const res = await fetch(CHAT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMessage.content, history, cards: true, unanswered: true }),
        signal: request.signal,
      });

      if (res.status === 429) {
        const retryAfter = res.headers.get('Retry-After');
        const minutes = retryAfter ? Math.ceil(Number(retryAfter) / 60) : 15;
        throw new LimitError(`You've sent a lot of messages! Please wait ${minutes} minute${minutes !== 1 ? 's' : ''} before trying again.`);
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `Request failed (${res.status})`);
      }

      const contentType = res.headers.get('Content-Type') ?? '';

      if (contentType.includes('text/event-stream')) {
        // Streaming response — read SSE chunks and append incrementally
        const reader = res.body?.getReader();
        if (!reader) throw new Error('No response body');

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const jsonStr = line.slice(6).trim();
              if (jsonStr === '[DONE]') continue;
              try {
                const chunk = JSON.parse(jsonStr);
                const text: string =
                  chunk?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
                if (text) appendReply(text);
              } catch {
                // Ignore malformed chunks
              }
            }
          }
        }
        if (assistantId === null) appendReply(FALLBACK_REPLY);
      } else {
        // Fallback for non-streaming response (e.g. error JSON)
        const data = await res.json();
        appendReply(data.text ?? FALLBACK_REPLY);
      }
      setStatus({ kind: 'idle' });
    } catch (err) {
      // Partial streamed text (if any) stays; the error banner explains the cut.
      setStatus(
        request.signal.aborted
          ? { kind: 'idle' }
          : { kind: 'error', message: err instanceof Error ? err.message : 'An error occurred', canRetry: !(err instanceof LimitError) }
      );
    }
  }, [busy]);

  const handleSendMessage = useCallback(() => {
    if (!input.trim() || busy) return;
    setInput('');
    void ask(input, messages);
  }, [ask, input, busy, messages]);

  const lastQuestion = messages.map((m) => m.role).lastIndexOf('user');
  // Failed, or stopped before any answer came.
  const canRetry =
    lastQuestion !== -1 &&
    (status.kind === 'error' ? status.canRetry : status.kind === 'idle' && lastQuestion === messages.length - 1);
  const lastMessage = messages[messages.length - 1];
  const left = messagesLeft();
  const nextQuestions =
    status.kind === 'idle' && lastMessage?.role === 'assistant'
      ? followUps(lastMessage.content, messages.filter((m) => m.role === 'user').map((m) => m.content))
          .filter((q) => left > 0 || instantAnswer(q))
      : [];
  const handleRetry = () => void ask(messages[lastQuestion].content, messages.slice(0, lastQuestion));

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage();
      }
    },
    [handleSendMessage]
  );

  return (
    <>
      {showHint && !isOpen && (
        <button
          type="button"
          onClick={toggleChat}
          className="fixed bottom-9 right-24 z-50 rounded-full border border-border bg-card px-4 py-2 text-sm text-foreground shadow-lg hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Ask me about Joven
        </button>
      )}

      {/* Floating Chat Button */}
      <motion.button
        onClick={toggleChat}
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        aria-label={isOpen ? 'Close chat' : 'Open chat'}
      >
        <AnimatePresence mode="wait">
          {isOpen ? (
            <motion.div
              key="close"
              initial={{ rotate: -90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: 90, opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <XIcon className="h-6 w-6" />
            </motion.div>
          ) : (
            <motion.div
              key="chat"
              initial={{ rotate: 90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: -90, opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <ChatCircleDotsIcon className="h-6 w-6" />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.button>

      {/* Chat Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            // Grows out of the round button: above it on phones, beside it on wide screens.
            initial={{ opacity: 0, scale: 0.1 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.1, transition: { duration: 0.18 } }}
            transition={{ type: 'spring', damping: 26, stiffness: 300 }}
            className="origin-[calc(100%-1.75rem)_calc(100%+2.5rem)] lg:origin-[calc(100%+2.75rem)_calc(100%-1.75rem)] fixed bottom-24 right-6 z-50 flex h-[500px] w-[350px] flex-col overflow-hidden rounded-lg border border-border bg-card shadow-xl sm:w-[400px] lg:bottom-6 lg:right-24 lg:h-[600px] lg:w-[25vw] lg:min-w-[350px] lg:max-w-[450px]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border bg-muted/50 px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                  <ChatCircleDotsIcon className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <h3 className="whitespace-nowrap text-sm font-semibold text-foreground">Ask about Joven</h3>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setContactDraft((d) => (d === null ? '' : null))}
                  aria-pressed={contactDraft !== null}
                  className="flex items-center gap-1 whitespace-nowrap rounded p-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <EnvelopeSimpleIcon className="act-lift h-4 w-4" />
                  Message him
                </button>
                {messages.length > 0 && (
                  <button
                    onClick={handleClearHistory}
                    disabled={busy}
                    className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                    title="Clear chat history"
                    aria-label="Clear chat history"
                  >
                    <TrashIcon className="act-shake h-4 w-4" />
                  </button>
                )}
                <button
                  onClick={closeChat}
                  className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Close chat"
                >
                  <XIcon className="h-4 w-4" />
                </button>
              </div>
            </div>

            {contactDraft !== null ? (
              <ChatContactForm draft={contactDraft} onBack={() => setContactDraft(null)} />
            ) : (
            <>
            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4">
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-muted-foreground">
                  <ChatCircleDotsIcon className="mb-2 h-8 w-8" />
                  <p className="text-sm">Ask me anything about Joven!</p>
                  <p className="mt-1 text-xs">Research, projects, photography, or how to collaborate.</p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {CHAT_ANSWERS.map(({ question }) => (
                      <button
                        key={question}
                        type="button"
                        onClick={() => void ask(question, messages)}
                        className={chipClass}
                      >
                        {question}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((message) => (
                    <motion.div
                      key={message.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25 }}
                      className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                          message.role === 'user'
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted text-foreground'
                        }`}
                      >
                        {message.role === 'user' ? (
                          <p className="whitespace-pre-wrap break-words">{message.content}</p>
                        ) : (
                          <Suspense
                            fallback={
                              <span
                                className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-current opacity-50"
                                aria-hidden="true"
                              />
                            }
                          >
                            <LazyReactMarkdown
                              components={{
                                p: ({ children }) => (
                                  <p className="mb-1 last:mb-0 break-words">{children}</p>
                                ),
                                strong: ({ children }) => (
                                  <strong className="font-semibold text-foreground">{children}</strong>
                                ),
                                em: ({ children }) => <em className="italic">{children}</em>,
                                ul: ({ children }) => (
                                  <ul className="my-1 ml-4 list-disc space-y-0.5">{children}</ul>
                                ),
                                ol: ({ children }) => (
                                  <ol className="my-1 ml-4 list-decimal space-y-0.5">{children}</ol>
                                ),
                                li: ({ children }) => <li className="leading-snug">{children}</li>,
                                a: ({ href, children }) => (
                                  <a
                                    href={href}
                                    {...(href?.startsWith('#')
                                      ? { onClick: handleOpenTab }
                                      : { target: '_blank', rel: 'noopener noreferrer' })}
                                    className="underline underline-offset-2 hover:opacity-80"
                                  >
                                    {children}
                                  </a>
                                ),
                                code: ({ children }) => (
                                  <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-xs dark:bg-white/10">
                                    {children}
                                  </code>
                                ),
                                pre: ({ children }) => (
                                  <pre className="my-1 overflow-x-auto rounded bg-black/10 p-2 font-mono text-xs dark:bg-white/10">
                                    {children}
                                  </pre>
                                ),
                                h1: ({ children }) => (
                                  <p className="font-semibold text-foreground">{children}</p>
                                ),
                                h2: ({ children }) => (
                                  <p className="font-semibold text-foreground">{children}</p>
                                ),
                                h3: ({ children }) => (
                                  <p className="font-medium text-foreground">{children}</p>
                                ),
                                blockquote: ({ children }) => (
                                  <blockquote className="border-l-2 border-current pl-2 opacity-80">
                                    {children}
                                  </blockquote>
                                ),
                              }}
                            >
                              {splitReply(message.content).text}
                            </LazyReactMarkdown>
                            <LazyChatCards
                              ids={splitReply(message.content).cardIds}
                              text={busy && message === messages[messages.length - 1] ? '' : message.content}
                              onOpenTab={handleOpenTab}
                            />
                            {!busy && splitReply(message.content).cardIds.includes('unanswered') && (
                              <button
                                type="button"
                                onClick={() => setContactDraft(messages[messages.indexOf(message) - 1]?.content ?? '')}
                                className="mt-2 flex items-center gap-1.5 rounded text-xs font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <EnvelopeSimpleIcon className="act-lift h-3.5 w-3.5" />
                                Ask Joven directly
                              </button>
                            )}
                          </Suspense>
                        )}
                        <p
                          className={`mt-1 text-xs ${
                            message.role === 'user' ? 'text-primary-foreground/70' : 'text-muted-foreground'
                          }`}
                        >
                          {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </motion.div>
                  ))}
                  {status.kind === 'sending' && (
                    <div className="flex justify-start">
                      <ChatThinking />
                    </div>
                  )}
                  {nextQuestions.length > 0 && (
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Follow-up questions">
                      {nextQuestions.map((question) => (
                        <button key={question} type="button" onClick={() => void ask(question, messages)} className={chipClass}>
                          {question}
                        </button>
                      ))}
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Error */}
            {status.kind === 'error' && (
              <div role="alert" className="border-t border-destructive/20 bg-destructive/10 px-4 py-2 text-xs text-destructive">
                {status.message}
              </div>
            )}
            {canRetry && (
              <button
                type="button"
                onClick={handleRetry}
                className="flex items-center justify-center gap-1.5 border-t border-border py-2 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <ArrowCounterClockwiseIcon className="act-back h-3.5 w-3.5" />
                Try again
              </button>
            )}

            {/* Input */}
            <div className="border-t border-border p-4">
              <div className="flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  rows={1}
                  maxLength={MAX_CONTENT_LENGTH}
                  aria-label="Your message"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type your message…"
                  disabled={busy}
                  className="max-h-32 min-h-10 flex-1 resize-none rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                />
                {busy ? (
                  <button
                    onClick={() => requestRef.current?.abort()}
                    className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
                    aria-label="Stop answering"
                  >
                    <StopIcon weight="fill" className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    onClick={handleSendMessage}
                    disabled={!input.trim()}
                    className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                    aria-label="Send message"
                  >
                    <PaperPlaneTiltIcon className="act-fly h-4 w-4" />
                  </button>
                )}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Questions I can’t answer are saved for Joven to see.</p>
              {left <= 2 && (
                <p role="status" className="mt-1 text-xs font-medium text-foreground">
                  {left === 0
                    ? 'No messages left for now. The suggested questions still work.'
                    : `${left} ${left === 1 ? 'message' : 'messages'} left for now.`}
                </p>
              )}
            </div>
            </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
