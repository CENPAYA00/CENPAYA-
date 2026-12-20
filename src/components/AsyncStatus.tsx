import type { ReactNode } from 'react';

type Props = { loading?: boolean; error?: string | null; empty?: boolean; onRetry?: () => void; children: ReactNode };

export default function AsyncStatus({ loading, error, empty, onRetry, children }: Props) {
  if (loading) return <div role="status" aria-live="polite" className="rounded-2xl p-6 text-center">Loading…</div>;
  if (error) return <section role="alert" className="rounded-2xl border border-red-300 p-5"><p>Unable to load this section: {error}</p>{onRetry && <button type="button" onClick={onRetry} className="mt-3 rounded-lg px-4 py-2 border">Try again</button>}</section>;
  if (empty) return <section className="rounded-2xl p-6 text-center">Nothing here yet</section>;
  return <>{children}</>;
}
