'use client';

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main>
      <section className="panel">
        <h1>Can’t load the dashboard</h1>
        <p>The API didn’t answer. Is it running on port 4000? (<code>npm run dev</code> starts both.)</p>
        <pre className="muted small">{error.message}</pre>
        <button onClick={reset}>Try again</button>
      </section>
    </main>
  );
}
