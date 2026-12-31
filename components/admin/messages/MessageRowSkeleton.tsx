import Skeleton from "@/components/ui/skeleton/Skeleton";
export function MessageRowSkeleton() {
  return <div data-skeleton="message-row" aria-hidden="true" className="flex gap-3 items-center p-3 border-b border-badge-border">
    <Skeleton className="h-4 w-4 rounded shrink-0"/>
    <div className="flex-1 min-w-0 space-y-2"><div className="flex justify-between gap-3"><Skeleton className="h-5 w-2/3 rounded"/><Skeleton className="h-3 w-12 rounded shrink-0"/></div><Skeleton className="h-3 w-3/4 rounded"/></div>
  </div>;
}
