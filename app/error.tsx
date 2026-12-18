"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="wrap page empty">
      <h1>We couldn’t load this page.</h1>
      <button className="btn" onClick={reset}>
        Try again
      </button>{" "}
      <a href="/">Home</a>
    </main>
  );
}
