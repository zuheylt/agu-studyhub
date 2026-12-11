/** Placeholder while an admin page checks the session and loads data. */
export function AdminLoading() {
  return (
    <div aria-hidden="true" className="space-y-4 motion-safe:animate-pulse">
      <div className="h-6 w-1/3 rounded bg-stone-200" />
      <div className="h-32 rounded bg-white" />
      <div className="h-32 rounded bg-white" />
    </div>
  );
}
