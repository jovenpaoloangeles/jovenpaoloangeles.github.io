import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChatbotWidget } from '../ChatbotWidget';
import { CHAT_ENDPOINT } from '@/lib/chat-config';

// ── Mock react-markdown to render content as plain text in jsdom ─────────────
vi.mock('react-markdown', () => ({
  default: ({ children }: { children: string }) => <>{children}</>,
}));
vi.mock('remark-gfm', () => ({ default: () => {} }));

// ── Mock framer-motion to skip animations in jsdom ────────────────────────────
vi.mock('framer-motion', () => {
  // Motion-only props must be stripped before reaching the DOM element.
  const MOTION_PROPS = ['whileHover', 'whileTap', 'initial', 'animate', 'exit', 'transition'];
  const domOnly = (props: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(props).filter(([k]) => !MOTION_PROPS.includes(k)));

  return {
    motion: {
      button: ({ children, ...props }: React.ComponentPropsWithRef<'button'> & Record<string, unknown>) => (
        <button {...domOnly(props)}>{children}</button>
      ),
      div: ({ children, ...props }: React.ComponentPropsWithRef<'div'> & Record<string, unknown>) => (
        <div {...domOnly(props)}>{children}</div>
      ),
    },
    AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  };
});

// ── Constants ─────────────────────────────────────────────────────────────────
const STORAGE_KEY = 'portfolio_chat_history';
const EDGE_URL = CHAT_ENDPOINT;

// ── fetch mock factories ──────────────────────────────────────────────────────

/** Helper to create a ReadableStream from a string */
function textStream(text: string): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(text));
      controller.close();
    },
  });
}

/** Simulate a streaming SSE response from the edge function */
function fetchStreamOk(text = 'Hello from Joven!') {
  // Send text in two chunks to simulate streaming
  const mid = Math.ceil(text.length / 2);
  const chunk1 = text.slice(0, mid);
  const chunk2 = text.slice(mid);

  const event1 = JSON.stringify({
    candidates: [{ content: { parts: [{ text: chunk1 }] } }],
  });
  const event2 = JSON.stringify({
    candidates: [{ content: { parts: [{ text: chunk2 }] } }],
  });

  const body = textStream(`data: ${event1}\n\ndata: ${event2}\n\n`);

  return vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    body,
    headers: new Headers({ 'Content-Type': 'text/event-stream' }),
  });
}

function fetchError(status = 500, error = 'Internal server error') {
  return vi.fn().mockResolvedValue({
    ok: false,
    status,
    json: async () => ({ error }),
    headers: new Headers(),
  });
}

function fetchRateLimit(retryAfterSeconds = 900) {
  return vi.fn().mockResolvedValue({
    ok: false,
    status: 429,
    json: async () => ({}),
    headers: new Headers({ 'Retry-After': String(retryAfterSeconds) }),
  });
}

function fetchPending() {
  return vi.fn().mockReturnValue(new Promise<never>(() => {}));
}

// ── Test suite ────────────────────────────────────────────────────────────────
describe('ChatbotWidget', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  // ── Initial render ──────────────────────────────────────────────────────────
  describe('initial render', () => {
    it('renders the floating toggle button', () => {
      render(<ChatbotWidget />);
      expect(screen.getByRole('button', { name: /open chat/i })).toBeInTheDocument();
    });

    it('does not show the chat panel initially', () => {
      render(<ChatbotWidget />);
      expect(screen.queryByPlaceholderText(/type your message/i)).not.toBeInTheDocument();
    });
  });

  // ── Opening / closing ───────────────────────────────────────────────────────
  describe('open and close', () => {
    it('opens the chat panel when the toggle button is clicked', async () => {
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      expect(screen.getByPlaceholderText(/type your message/i)).toBeInTheDocument();
    });

    it('closes the chat panel via the header close button', async () => {
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      // The header has a dedicated close button (second one with this label)
      const closeButtons = screen.getAllByRole('button', { name: /close chat/i });
      await user.click(closeButtons[closeButtons.length - 1]);
      expect(screen.queryByPlaceholderText(/type your message/i)).not.toBeInTheDocument();
    });
  });

  // ── Empty state ─────────────────────────────────────────────────────────────
  describe('empty state', () => {
    it('shows empty-state prompt when there are no messages', async () => {
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      expect(screen.getByText(/ask me anything about joven!/i)).toBeInTheDocument();
      expect(screen.getByText(/research, projects, photography/i)).toBeInTheDocument();
    });

    it('send button is disabled when input is empty', async () => {
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      expect(screen.getByRole('button', { name: /send message/i })).toBeDisabled();
    });
  });

  // ── Sending messages ────────────────────────────────────────────────────────
  describe('sending messages', () => {
    it('enables the send button when the input has text', async () => {
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Hello');
      expect(screen.getByRole('button', { name: /send message/i })).toBeEnabled();
    });

    it('displays the user message bubble after sending', async () => {
      vi.stubGlobal('fetch', fetchStreamOk());
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Where does he study?');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      expect(screen.getByText('Where does he study?')).toBeInTheDocument();
    });

    it('clears the input field after sending', async () => {
      vi.stubGlobal('fetch', fetchStreamOk());
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      const input = screen.getByPlaceholderText(/type your message/i);
      await user.type(input, 'Hello');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      expect(input).toHaveValue('');
    });

    it('displays the assistant response after a successful fetch', async () => {
      vi.stubGlobal('fetch', fetchStreamOk('Joven is a PhD candidate at UP.'));
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Where does he study?');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      await waitFor(() => {
        expect(screen.getByText('Joven is a PhD candidate at UP.')).toBeInTheDocument();
      });
      // streaming replaces the "Thinking…" indicator rather than stacking under it
      expect(screen.queryByText(/thinking/i)).not.toBeInTheDocument();
    });

    it('submits the message when Enter is pressed', async () => {
      const mockFetch = fetchStreamOk();
      vi.stubGlobal('fetch', mockFetch);
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Hello{Enter}');
      expect(mockFetch).toHaveBeenCalledOnce();
    });

    it('does not submit when Shift+Enter is pressed', async () => {
      const mockFetch = vi.fn();
      vi.stubGlobal('fetch', mockFetch);
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Hello');
      await user.keyboard('{Shift>}{Enter}{/Shift}');
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('calls the edge function URL with the correct payload', async () => {
      const mockFetch = fetchStreamOk();
      vi.stubGlobal('fetch', mockFetch);
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Where does Joven study?');
      await user.click(screen.getByRole('button', { name: /send message/i }));

      expect(mockFetch).toHaveBeenCalledWith(
        EDGE_URL,
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('Where does Joven study?'),
        }),
      );

      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body).toHaveProperty('message', 'Where does Joven study?');
      expect(body).toHaveProperty('history');
      expect(Array.isArray(body.history)).toBe(true);
    });

    it('sends previous messages as history in Gemini format', async () => {
      const mockFetch = fetchStreamOk('Second response');
      vi.stubGlobal('fetch', mockFetch);
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));

      // First message
      await user.type(screen.getByPlaceholderText(/type your message/i), 'First message');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      await waitFor(() => screen.getByText('Second response'));

      // Second message — history should contain first exchange
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Second message');
      await user.click(screen.getByRole('button', { name: /send message/i }));

      const secondCallBody = JSON.parse(mockFetch.mock.calls[1][1].body);
      expect(secondCallBody.history).toHaveLength(2);
      expect(secondCallBody.history[0].role).toBe('user');
      expect(secondCallBody.history[1].role).toBe('model');
    });
  });

  // ── Loading state ───────────────────────────────────────────────────────────
  describe('loading state', () => {
    it('shows a loading indicator while waiting for the response', async () => {
      vi.stubGlobal('fetch', fetchPending());
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Hello');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      expect(screen.getByText(/thinking/i)).toBeInTheDocument();
    });

    it('swaps the send button for a stop button while loading', async () => {
      vi.stubGlobal('fetch', fetchPending());
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Hello');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      expect(screen.getByRole('button', { name: /stop answering/i })).toBeInTheDocument();
    });

    it('disables the text input while loading', async () => {
      vi.stubGlobal('fetch', fetchPending());
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Hello');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      expect(screen.getByPlaceholderText(/type your message/i)).toBeDisabled();
    });
  });

  // ── Error handling ──────────────────────────────────────────────────────────
  describe('error handling', () => {
    it('shows an error message when the network request fails', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')));
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Hello');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      await waitFor(() => {
        expect(screen.getByText('Network error')).toBeInTheDocument();
      });
    });

    it('shows an error message from a non-ok response', async () => {
      vi.stubGlobal('fetch', fetchError(500, 'Chatbot is temporarily unavailable.'));
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Hello');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      await waitFor(() => {
        expect(
          screen.getByText('Chatbot is temporarily unavailable.'),
        ).toBeInTheDocument();
      });
    });

    it('shows a human-readable rate limit message on 429', async () => {
      // 900 seconds = 15 minutes
      vi.stubGlobal('fetch', fetchRateLimit(900));
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Hello');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      await waitFor(() => {
        expect(screen.getByText(/15 minute/i)).toBeInTheDocument();
      });
    });

    it('shows singular "minute" for a 1-minute retry window', async () => {
      vi.stubGlobal('fetch', fetchRateLimit(60));
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Hello');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      await waitFor(() => {
        // should say "1 minute" not "1 minutes"
        expect(screen.getByText(/1 minute[^s]/i)).toBeInTheDocument();
      });
    });

    it('clears the error when a new message is sent', async () => {
      const user = userEvent.setup();
      // First request fails
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Oops')));
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Hello');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      await waitFor(() => screen.getByText('Oops'));

      // Second request succeeds
      vi.stubGlobal('fetch', fetchStreamOk('All good now'));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Retry');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      await waitFor(() => {
        expect(screen.queryByText('Oops')).not.toBeInTheDocument();
      });
    });
  });

  // ── Chat history ────────────────────────────────────────────────────────────
  describe('chat history', () => {
    it('does not show the clear history button when there are no messages', async () => {
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      expect(
        screen.queryByRole('button', { name: /clear chat history/i }),
      ).not.toBeInTheDocument();
    });

    it('shows the clear history button once messages exist', async () => {
      vi.stubGlobal('fetch', fetchStreamOk('Hi'));
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Hello');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: /clear chat history/i }),
        ).toBeInTheDocument();
      });
    });

    it('removes all messages when clear history is clicked', async () => {
      vi.stubGlobal('fetch', fetchStreamOk('Response'));
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Hello');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      await waitFor(() => screen.getByText('Response'));

      await user.click(screen.getByRole('button', { name: /clear chat history/i }));

      expect(screen.queryByText('Hello')).not.toBeInTheDocument();
      expect(screen.queryByText('Response')).not.toBeInTheDocument();
      expect(screen.getByText(/ask me anything about joven!/i)).toBeInTheDocument();
    });

    it('persists messages to localStorage after a response', async () => {
      vi.stubGlobal('fetch', fetchStreamOk('Stored response'));
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Hello');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      await waitFor(() => screen.getByText('Stored response'));

      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      expect(stored).toHaveLength(2);
      expect(stored[0].role).toBe('user');
      expect(stored[0].content).toBe('Hello');
      expect(stored[1].role).toBe('assistant');
      expect(stored[1].content).toBe('Stored response');
    });

    it('loads saved messages from localStorage on mount', async () => {
      const history = [
        {
          id: 'a',
          role: 'user',
          content: 'Saved question',
          timestamp: new Date().toISOString(),
        },
        {
          id: 'b',
          role: 'assistant',
          content: 'Saved answer',
          timestamp: new Date().toISOString(),
        },
      ];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));

      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      expect(screen.getByText('Saved question')).toBeInTheDocument();
      expect(screen.getByText('Saved answer')).toBeInTheDocument();
    });

    it('removes the localStorage key when clear history is clicked', async () => {
      vi.stubGlobal('fetch', fetchStreamOk());
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Hello');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      await waitFor(() =>
        screen.getByRole('button', { name: /clear chat history/i }),
      );

      await user.click(screen.getByRole('button', { name: /clear chat history/i }));
      // After clearing, the persistence effect re-runs with [] and writes back an
      // empty array. Verify the messages list is empty rather than checking for null.
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      expect(stored).toHaveLength(0);
    });
  });

  // ── History robustness ──────────────────────────────────────────────────────
  describe('history robustness', () => {
    it('ignores clear-history clicks while a response is streaming', async () => {
      vi.stubGlobal('fetch', fetchPending());
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      await user.type(screen.getByPlaceholderText(/type your message/i), 'Hello');
      await user.click(screen.getByRole('button', { name: /send message/i }));
      expect(screen.getByText('Hello')).toBeInTheDocument();
      expect(screen.getByText(/thinking/i)).toBeInTheDocument();

      // Trash button is disabled during streaming, and the handler itself no-ops
      // if a click still reaches it.
      const trash = screen.getByRole('button', { name: /clear chat history/i });
      expect(trash).toBeDisabled();
      fireEvent.click(trash);

      expect(screen.getByText('Hello')).toBeInTheDocument();
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      expect(stored.length).toBeGreaterThan(0);
    });

    it('still clears history when the chat is idle (guard does not over-block)', async () => {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify([
          {
            id: 'a',
            role: 'user',
            content: 'Saved question',
            timestamp: new Date().toISOString(),
          },
        ]),
      );
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      expect(screen.getByText('Saved question')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /clear chat history/i }));

      expect(screen.queryByText('Saved question')).not.toBeInTheDocument();
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      expect(stored).toHaveLength(0);
    });

    it('filters invalid entries out of restored history', async () => {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify([
          { role: 'enemy', content: 'bad role' },
          { content: 'no role' },
          null,
          { role: 'user', content: '   ' },
          {
            role: 'assistant',
            content: 'ok',
            id: 'a',
            timestamp: new Date().toISOString(),
          },
        ]),
      );
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      expect(screen.getByText('ok')).toBeInTheDocument();
      expect(screen.queryByText('bad role')).not.toBeInTheDocument();
      expect(screen.queryByText('no role')).not.toBeInTheDocument();
    });

    it('synthesizes id and timestamp for restored entries missing them', async () => {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify([{ role: 'user', content: 'No id or timestamp' }]),
      );
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      expect(screen.getByText('No id or timestamp')).toBeInTheDocument();
      // Missing timestamp is replaced with now, not an Invalid Date chip.
      expect(screen.queryByText(/invalid date/i)).not.toBeInTheDocument();
    });
  });

  describe('instant answers, stop and retry, leaving a message', () => {
    const open = async () => {
      const user = userEvent.setup();
      render(<ChatbotWidget />);
      await user.click(screen.getByRole('button', { name: /open chat/i }));
      return user;
    };
    const send = async (user: ReturnType<typeof userEvent.setup>, text: string) => {
      await user.type(screen.getByPlaceholderText(/type your message/i), text);
      await user.keyboard('{Enter}');
    };
    const call = (n: number) => vi.mocked(fetch).mock.calls[n];
    const sentBody = (n: number) => JSON.parse(call(n)[1]!.body as string);

    it('answers a prepared question without calling the backend', async () => {
      vi.stubGlobal('fetch', vi.fn());
      const user = await open();
      await user.click(screen.getByRole('button', { name: 'Can I see his CV?' }));
      expect(await screen.findByText(/open his CV/)).toBeInTheDocument();
      await send(user, 'who is JOVEN');
      expect(await screen.findByText(/Senior AI Engineer at DOST-ASTI/)).toBeInTheDocument();
      expect(fetch).not.toHaveBeenCalled();
    });

    it('stops a pending answer without an error, then asks the same thing again', async () => {
      vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => new Promise((_ok, fail) => {
        init.signal!.addEventListener('abort', () => fail(new DOMException('stopped', 'AbortError')));
      })));
      const user = await open();
      await send(user, 'Where does he study?');
      await user.click(screen.getByRole('button', { name: /stop answering/i }));
      const again = await screen.findByRole('button', { name: /try again/i });
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();

      vi.stubGlobal('fetch', fetchStreamOk('At UP.'));
      await user.click(again);
      expect(await screen.findByText('At UP.')).toBeInTheDocument();
      expect(sentBody(0)).toMatchObject({ message: 'Where does he study?', history: [] });
      expect(screen.getAllByText('Where does he study?')).toHaveLength(1);
      expect(screen.queryByRole('button', { name: /try again/i })).not.toBeInTheDocument();
    });

    it('offers no retry when the visitor is over the limit', async () => {
      vi.stubGlobal('fetch', fetchRateLimit(900));
      const user = await open();
      await send(user, 'Where does he study?');
      expect(await screen.findByRole('alert')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /try again/i })).not.toBeInTheDocument();
    });

    it('offers to pass an unanswered question to Joven, and sends the form', async () => {
      vi.stubGlobal('fetch', fetchStreamOk("I don't have that information.\n[[unanswered]]"));
      const user = await open();
      await send(user, 'What is his shoe size?');
      await user.click(await screen.findByRole('button', { name: /ask joven directly/i }));
      expect(screen.getByLabelText('Message')).toHaveValue('What is his shoe size?');

      vi.stubGlobal('fetch', vi.fn()
        .mockResolvedValueOnce({ ok: false, json: async () => ({ error: 'Inbox is full.' }) })
        .mockResolvedValueOnce({ ok: true }));
      await user.type(screen.getByLabelText('Your name'), 'Ana');
      await user.type(screen.getByLabelText('Your email'), 'ana@example.com');
      await user.click(screen.getByRole('button', { name: 'Send message' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('Inbox is full.');
      expect(screen.getByLabelText('Your name')).toHaveValue('Ana');
      await user.click(screen.getByRole('button', { name: 'Send message' }));
      expect(await screen.findByRole('status')).toHaveTextContent(/sent/i);
      expect(sentBody(1)).toEqual({ name: 'Ana', email: 'ana@example.com', message: 'What is his shoe size?' });
      expect(call(1)[0]).toBe(`${CHAT_ENDPOINT}?contact=1`);
    });
  });

  it('never opens by itself', () => {
    vi.useFakeTimers();
    try {
      localStorage.clear();
      sessionStorage.clear();
      render(<ChatbotWidget />);
      act(() => { vi.advanceTimersByTime(60_000); });
      expect(screen.queryByPlaceholderText(/type your message/i)).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
