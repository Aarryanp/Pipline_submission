// Shimmer placeholders shown while a screen loads, shaped like what is coming.
export function Loading({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-20 rounded-2xl" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-2xl bg-card p-4 shadow-card">
          <div className="skeleton size-11 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3.5 w-2/3" />
            <div className="skeleton h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function LoadingDetail() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-28 rounded-2xl" />
      <div className="skeleton h-40 rounded-2xl" />
      <div className="skeleton h-56 rounded-2xl" />
    </div>
  );
}

// Shapes for the three main screens, so the real screen lands in the same
// places instead of jumping from the generic shape above (7 Dec).

// Home: greeting, the two spotlight cards, then the "What your agent did" band.
export function LoadingHome() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-9 w-64 rounded-xl" />
      <div className="skeleton h-4 w-80 max-w-full" />
      <div className="grid gap-4 pt-2 md:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="space-y-3 rounded-card border border-border bg-card p-5">
            <div className="skeleton h-3 w-28" />
            <div className="skeleton h-5 w-2/3" />
            <div className="skeleton h-3.5 w-1/2" />
            <div className="skeleton h-9 w-24 rounded-lg" />
            <div className="flex gap-2 pt-1">
              <div className="skeleton h-11 w-28 rounded-full" />
              <div className="skeleton h-11 w-36 rounded-full" />
            </div>
          </div>
        ))}
      </div>
      <div className="skeleton h-5 w-40" />
      <div className="skeleton h-64 rounded-card" />
    </div>
  );
}

// Opportunities: the kind pills, then the list (and the open listing beside
// it on a laptop).
export function LoadingOpportunities() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="mb-3 flex gap-2 overflow-hidden">
        {[88, 112, 80, 110, 120].map((w, i) => (
          <div key={i} className="skeleton h-9 shrink-0 rounded-full" style={{ width: w }} />
        ))}
      </div>
      <div className="skeleton mb-3 h-4 w-72 max-w-full" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="overflow-hidden rounded-card border border-border bg-card">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex gap-3.5 border-t border-border px-5 py-4 first:border-t-0">
              <div className="skeleton size-11 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-2/3" />
                <div className="skeleton h-3 w-1/3" />
                <div className="flex gap-2 pt-1">
                  <div className="skeleton h-5 w-20 rounded-full" />
                  <div className="skeleton h-5 w-16 rounded-full" />
                </div>
              </div>
              <div className="skeleton size-11 shrink-0 rounded-full" />
            </div>
          ))}
        </div>
        <div className="hidden space-y-3 rounded-card border border-border bg-card p-6 lg:block">
          <div className="skeleton h-14 w-14 rounded-xl" />
          <div className="skeleton h-6 w-2/3" />
          <div className="grid grid-cols-2 gap-3">
            <div className="skeleton h-16 rounded-xl" />
            <div className="skeleton h-16 rounded-xl" />
          </div>
          <div className="skeleton h-11 rounded-xl" />
          <div className="skeleton h-40 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

// Clients: title and buttons, the filters, then the list (and the open
// business beside it on a laptop).
export function LoadingClients() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:mb-8">
        <div className="space-y-2">
          <div className="skeleton h-8 w-36 rounded-xl" />
          <div className="skeleton h-4 w-72 max-w-full" />
        </div>
        <div className="flex gap-2">
          <div className="skeleton h-11 w-20 rounded-xl" />
          <div className="skeleton h-11 w-24 rounded-xl" />
          <div className="skeleton h-11 w-36 rounded-xl" />
        </div>
      </div>
      <div className="grid overflow-hidden rounded-card border border-border bg-card lg:min-h-[640px] lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]">
        <div className="lg:border-r lg:border-border">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 border-t border-border px-4 py-3 first:border-t-0">
              <div className="skeleton size-9 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-3.5 w-2/3" />
                <div className="skeleton h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
        <div className="hidden space-y-3 p-6 lg:block">
          <div className="skeleton h-6 w-1/2" />
          <div className="skeleton h-3.5 w-1/3" />
          <div className="skeleton h-80 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
