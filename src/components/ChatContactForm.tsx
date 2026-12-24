import { useState } from 'react';
import { CHAT_ENDPOINT } from '@/lib/chat-config';
import { Input } from '@/components/ui/input';

// editing ──submit──▶ sending ──ok──▶ sent
//    ▲ (with error)        │
//    └──────── fail ───────┘
type FormStatus = { kind: 'editing'; error?: string } | { kind: 'sending' } | { kind: 'sent' };

const labelClass = 'block space-y-1 text-xs font-medium text-foreground';

/** Sends Joven a message through the chat backend. `draft` pre-fills the text. */
export function ChatContactForm({ draft, onBack }: { draft: string; onBack: () => void }) {
  const [status, setStatus] = useState<FormStatus>({ kind: 'editing' });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body = JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)));
    setStatus({ kind: 'sending' });
    try {
      const res = await fetch(`${CHAT_ENDPOINT}?contact=1`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      setStatus({ kind: 'sent' });
    } catch (err) {
      const reason = err instanceof Error && !(err instanceof TypeError) && err.message;
      setStatus({ kind: 'editing', error: reason || 'Your message could not be sent. Please email jovenpaoloangeles@gmail.com instead.' });
    }
  };

  const back = (
    <button type="button" onClick={onBack} className="rounded px-3 py-2 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      Back to chat
    </button>
  );

  if (status.kind === 'sent') {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4 text-center">
        <p role="status" className="text-sm text-foreground">Sent. Joven will reply to your email.</p>
        {back}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex-1 space-y-3 overflow-y-auto p-4">
      <p className="text-sm text-foreground">Leave a message and Joven will reply by email.</p>
      <label className={labelClass}>
        <span>Your name</span>
        <Input name="name" autoComplete="name" required maxLength={100} autoFocus />
      </label>
      <label className={labelClass}>
        <span>Your email</span>
        <Input name="email" type="email" autoComplete="email" required maxLength={200} />
      </label>
      <label className={labelClass}>
        <span>Message</span>
        <textarea
          name="message"
          required
          maxLength={2000}
          rows={4}
          defaultValue={draft}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        />
      </label>
      {status.kind === 'editing' && status.error && (
        <p role="alert" className="text-xs text-destructive">{status.error}</p>
      )}
      <div className="flex items-center justify-between">
        {back}
        <button
          type="submit"
          disabled={status.kind === 'sending'}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {status.kind === 'sending' ? 'Sending…' : 'Send message'}
        </button>
      </div>
      <p className="text-xs text-muted-foreground">Your details are saved only so Joven can reply.</p>
    </form>
  );
}
