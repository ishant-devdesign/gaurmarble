export function EntryCardSkeleton() {
  return <div aria-hidden="true" className="rounded-3xl border border-badge-border bg-white p-3 md:p-4 flex flex-col gap-3 motion-safe:animate-pulse">
    <div className="flex gap-3"><div className="w-24 sm:w-32 md:w-36 aspect-square rounded-2xl bg-gray-200 shrink-0"/><div className="flex-1 space-y-3"><div className="h-6 w-28 rounded-full bg-gray-200"/><div className="h-7 w-3/4 rounded-lg bg-gray-200"/><div className="h-4 w-full rounded-lg bg-gray-200"/><div className="h-6 w-2/3 rounded-full bg-gray-200"/></div></div>
    <div className="border-t border-badge-border pt-2 flex justify-end gap-2"><div className="h-9 w-16 rounded-full bg-gray-200"/><div className="h-9 w-16 rounded-full bg-gray-200"/></div>
  </div>;
}
