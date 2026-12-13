export default function MenuNotice({ status, error, onRetry }) {
  if (status === "ready") return null;

  const loading = status === "loading";
  return (
    <div
      className="border border-beige bg-ivory px-6 py-10 text-center"
      role={loading ? "status" : "alert"}
      aria-live="polite"
    >
      <p className="font-serif text-3xl text-ink">{loading ? "Preparing the menu" : "The menu is unavailable"}</p>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted">
        {loading ? "Connecting to the restaurant menu…" : error}
      </p>
      {!loading ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 border border-ink px-5 py-3 text-[0.68rem] tracking-[0.2em] text-ink uppercase transition hover:bg-ink hover:text-ivory"
        >
          Try again
        </button>
      ) : null}
    </div>
  );
}
