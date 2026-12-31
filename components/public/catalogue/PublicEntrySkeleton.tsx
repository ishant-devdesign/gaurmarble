import Skeleton from "@/components/ui/skeleton/Skeleton";
export default function PublicEntrySkeleton() {
 return <div aria-hidden="true" data-skeleton="public-stone" className="flex flex-col max-w-md bg-card-background p-2 rounded-4xl w-full">
  <Skeleton className="aspect-square rounded-3xl w-full"/>
  <div className="flex flex-col gap-3 p-1 pt-3"><Skeleton className="h-6 w-3/4 rounded"/><Skeleton className="h-4 w-full rounded"/><Skeleton className="h-4 w-5/6 rounded"/><div className="flex flex-wrap gap-2 pt-2"><Skeleton className="h-6 w-20 rounded-full"/><Skeleton className="h-6 w-24 rounded-full"/></div><Skeleton className="h-9 w-36 rounded-full"/></div>
 </div>;
}
