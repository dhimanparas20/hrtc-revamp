"use client";

export default function PanelError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="raised mx-auto max-w-lg rounded-2xl p-8 text-center">
      <h1 className="text-xl font-bold">This page could not load</h1>
      <p className="mt-2 text-muted">The panel keeps all its data in Redis. It may be unreachable for a moment.</p>
      <button type="button" onClick={reset} className="btn btn-primary mt-5">Try again</button>
    </div>
  );
}
