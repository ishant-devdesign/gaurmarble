import Skeleton from "@/components/ui/skeleton/Skeleton";
import { EntryCardSkeleton } from "@/components/admin/catalogue/EntryCardSkeleton";
import { MessageRowSkeleton } from "@/components/admin/messages/MessageRowSkeleton";

export type AdminRoute = "inventory" | "tags" | "guides" | "messages" | "settings";
const titles: Record<AdminRoute,string> = {inventory:"Catalogue Management",tags:"Tags Management",guides:"Guide Studio",messages:"Inquiries",settings:"Settings"};
export function adminRoute(path:string):AdminRoute {
  if(path.includes("/tags"))return "tags";
  if(path.includes("/guides"))return "guides";
  if(path.includes("/messages"))return "messages";
  if(path.includes("/settings"))return "settings";
  return "inventory";
}
export function InventoryGridSkeleton({count=10}:{count?:number}){
  return <div data-skeleton="inventory-grid" className="grid grid-cols-1 2xl:grid-cols-2 gap-2 md:gap-3 items-start">{Array.from({length:count},(_,index)=><EntryCardSkeleton key={index}/>)}</div>;
}
export function SessionRowsSkeleton(){
  return <div data-skeleton="sessions" aria-busy="true" role="status" className="flex flex-col gap-4"><span className="sr-only">Loading login sessions</span><div className="rounded-2xl bg-input-background border border-badge-border p-4 flex gap-3"><Skeleton className="h-6 w-6 rounded-full shrink-0"/><div className="flex-1 space-y-2"><Skeleton className="h-5 w-32 rounded"/><Skeleton className="h-4 max-w-md w-full rounded"/></div></div><Skeleton className="h-3 max-w-2xl w-full rounded"/><div className="grid grid-cols-1 xl:grid-cols-2 gap-3">{Array.from({length:2},(_,i)=><div key={i} className="rounded-3xl border border-badge-border bg-white p-4 flex flex-col gap-3"><div className="flex items-center gap-3"><Skeleton className="w-12 h-12 rounded-2xl shrink-0"/><div className="flex-1 space-y-2"><Skeleton className="h-6 w-3/4 rounded"/><Skeleton className="h-4 w-1/2 rounded"/></div><Skeleton className="h-6 w-16 rounded-full"/></div>{Array.from({length:4},(_,j)=><div key={j} className="grid grid-cols-[100px_1fr] gap-2"><Skeleton className="h-4 w-20 rounded"/><Skeleton className="h-4 w-3/4 rounded"/></div>)}<Skeleton className="h-9 w-28 rounded-full self-end"/></div>)}</div></div>;
}
function Inventory(){return <><div className="flex flex-col md:flex-row gap-2 py-1 md:py-3"><div className="flex gap-2 flex-1"><Skeleton className="h-14 w-24 rounded-full"/><Skeleton className="h-14 flex-1 rounded-full"/></div><Skeleton className="h-14 w-32 rounded-full"/></div><div className="min-h-0 flex-1 overflow-hidden"><InventoryGridSkeleton/></div><div className="flex justify-between gap-3 pt-4"><Skeleton className="h-12 w-40 rounded-full"/><div className="flex gap-3">{[0,1,2,3].map(i=><Skeleton className="w-12 h-12 rounded-full" key={i}/>)}</div></div></>;}
function Tags(){return <div className="min-h-0 flex-1 overflow-hidden"><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
  <div className="bg-white rounded-3xl p-3 flex flex-col justify-center items-center min-h-65 border-4 border-dashed border-badge-border gap-3"><Skeleton className="w-10 h-10 rounded-full"/><Skeleton className="w-24 h-5 rounded"/><Skeleton className="h-3 w-40 rounded"/></div>
  {Array.from({length:5},(_,i)=><div key={i} className="rounded-3xl p-3 flex flex-col min-h-65 border border-badge-border bg-white gap-5"><div className="flex items-center justify-between"><div className="flex items-center gap-3"><Skeleton className="w-12 h-12 rounded-full"/><Skeleton className="h-6 w-28 rounded"/></div><Skeleton className="h-9 w-9 rounded-full"/></div><div className="flex flex-wrap gap-2">{[20,24,16,28,20,16].map((w,j)=><Skeleton key={j} className={`h-8 rounded-full ${w===20?"w-20":w===24?"w-24":w===28?"w-28":"w-16"}`}/>)}</div><Skeleton className="h-9 w-28 rounded-full mt-auto"/></div>)}
</div></div>;}
function Messages(){return <div className="flex gap-3 min-h-0 flex-1">
 <div className="w-full md:w-[42%] lg:w-[38%] max-w-xl flex flex-col gap-3 min-h-0"><div className="flex gap-1 rounded-3xl bg-input-background p-1">{[0,1,2,3].map(i=><Skeleton key={i} className="h-10 flex-1 rounded-full"/>)}</div><Skeleton className="h-12 rounded-full"/><div className="border border-badge-border bg-white rounded-3xl flex flex-col min-h-0 flex-1 overflow-hidden"><div className="p-3 border-b border-badge-border flex gap-2"><Skeleton className="h-4 w-4 rounded"/><Skeleton className="h-4 w-20 rounded"/></div>{Array.from({length:6},(_,i)=><MessageRowSkeleton key={i}/>)}</div></div>
 <div className="hidden md:flex md:flex-1 flex-col min-w-0 rounded-3xl border border-badge-border bg-white overflow-hidden"><div className="border-b p-4 border-badge-border flex justify-between"><Skeleton className="h-4 w-32 rounded"/><Skeleton className="w-8 h-8 rounded-full"/></div><div className="p-6 space-y-5"><Skeleton className="h-9 w-3/4 rounded"/><Skeleton className="h-4 w-44 rounded"/><div className="flex gap-2"><Skeleton className="h-9 w-40 rounded-full"/><Skeleton className="h-9 w-24 rounded-full"/></div><div className="border-t border-badge-border pt-5 space-y-3"><Skeleton className="h-6 w-32 rounded"/><Skeleton className="h-4 w-full rounded"/><Skeleton className="h-4 w-5/6 rounded"/><Skeleton className="h-4 w-2/3 rounded"/></div></div></div>
 </div>;}
export function GuideRowsSkeleton(){return <div data-skeleton="guide-rows" role="status" aria-busy="true" className="space-y-2">
 <span className="sr-only">Loading guide list</span>{Array.from({length:5},(_,i)=><div key={i} aria-hidden="true" className="rounded-3xl border border-badge-border p-4 sm:p-5 flex items-start gap-3">
  <div className="flex-1 min-w-0 space-y-2"><div className="flex flex-wrap gap-2"><Skeleton className="h-7 w-24 rounded-full"/><Skeleton className="h-4 w-28 rounded self-center"/></div><Skeleton className="h-6 w-3/4 rounded"/><Skeleton className="h-4 w-full rounded"/><Skeleton className="h-4 w-1/2 rounded"/></div><Skeleton className="h-5 w-5 rounded shrink-0 mt-2"/></div>)}</div>;}
function Guides(){return <><div className="flex flex-col sm:flex-row gap-2 mt-2"><Skeleton className="h-12 flex-1 min-w-40 rounded-2xl"/><Skeleton className="h-12 w-28 rounded-2xl"/></div><div className="min-h-0 flex-1 overflow-hidden"><GuideRowsSkeleton/></div><div className="flex justify-between items-center gap-2"><Skeleton className="h-11 w-24 rounded-full"/><Skeleton className="h-4 w-12 rounded"/><Skeleton className="h-11 w-24 rounded-full"/></div></>;}
function Settings(){return <><div className="flex gap-1 mt-3 bg-input-background p-1 rounded-full w-fit"><Skeleton className="h-9 w-32 rounded-full"/><Skeleton className="h-9 w-32 rounded-full"/></div><div className="max-w-xl flex flex-col gap-4 mt-3 min-h-0 overflow-hidden">{Array.from({length:5},(_,i)=><div key={i} className="space-y-2"><Skeleton className="h-4 w-28 rounded"/><Skeleton className="h-14 w-full rounded-full"/></div>)}<div className="grid md:grid-cols-2 gap-4">{[0,1].map(i=><div key={i} className="space-y-2"><Skeleton className="h-4 w-20 rounded"/><Skeleton className="h-14 w-full rounded-full"/></div>)}</div><Skeleton className="h-5 w-40 rounded"/><Skeleton className="h-12 w-40 rounded-full"/></div></>;}
export default function AdminRouteSkeleton({route}:{route:AdminRoute}){
 return <section role="status" aria-busy="true" data-route-skeleton={route} className="flex flex-col p-1 md:p-3 gap-1 md:gap-3 flex-1 h-full min-h-0 overflow-hidden motion-safe:transition-opacity">
  <span className="sr-only">Loading {titles[route]}</span><div aria-hidden="true" className="text-5xl md:text-7xl font-light py-1">{titles[route]}</div>
  {route==="inventory"?<Inventory/>:route==="tags"?<Tags/>:route==="guides"?<Guides/>:route==="messages"?<Messages/>:<Settings/>}
 </section>;
}
