/** The favicon's J as a loader: the dot drops in and rocks. It waits a moment, so quick loads show nothing. */
export const LogoLoader = () => (
  <div role="status">
    <span className="sr-only">Loading…</span>
    <svg viewBox="30 -10 196 260" aria-hidden="true" className="logo-loader h-16 w-12">
      <path d="M168 24H212V146A84 84 0 0 1 44 146V134H88V146A40 40 0 0 0 168 146Z" className="fill-foreground" />
      <circle cx="128" cy="152" r="22" className="fill-gold" />
    </svg>
  </div>
);
