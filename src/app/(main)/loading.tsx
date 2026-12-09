export default function MainLoading() {
  return (
    <div className="container-page py-10" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="h-8 w-56 animate-pulse rounded-lg bg-line/70" />
      <div className="mt-3 h-4 w-80 max-w-full animate-pulse rounded bg-line/60" />
      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div
            key={index}
            className="overflow-hidden rounded-xl border border-line bg-white"
          >
            <div className="aspect-[4/3] animate-pulse bg-line/60" />
            <div className="space-y-2 p-4">
              <div className="h-3 w-20 animate-pulse rounded bg-line/60" />
              <div className="h-4 w-full animate-pulse rounded bg-line/70" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-line/60" />
              <div className="h-3 w-16 animate-pulse rounded bg-line/60" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
