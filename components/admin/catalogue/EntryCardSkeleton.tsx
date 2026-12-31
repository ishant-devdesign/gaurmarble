import Skeleton from "@/components/ui/skeleton/Skeleton";
export function EntryCardSkeleton() {
  return <div data-skeleton="inventory-card" aria-hidden="true" className="rounded-3xl border border-badge-border bg-white p-3 md:p-4 flex flex-col gap-3 min-w-0">
    <div className="flex gap-3"><Skeleton className="w-24 sm:w-32 md:w-36 aspect-square rounded-2xl shrink-0"/><div className="flex-1 min-w-0 space-y-3"><div className="flex gap-2 flex-wrap"><Skeleton className="h-6 w-20 rounded-full"/><Skeleton className="h-6 w-16 rounded-full"/></div><Skeleton className="h-7 w-3/4 rounded-lg"/><Skeleton className="h-4 w-full rounded-lg"/><div className="flex gap-2"><Skeleton className="h-6 w-20 rounded-full"/><Skeleton className="h-6 w-14 rounded-full"/></div></div></div>
    <div className="border-t border-badge-border pt-2 flex justify-between items-center gap-2"><Skeleton className="h-3 w-24 rounded"/><div className="flex gap-2"><Skeleton className="h-9 w-16 rounded-full"/><Skeleton className="h-9 w-20 rounded-full"/></div></div>
  </div>;
}
