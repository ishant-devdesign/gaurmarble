import Link from "next/link";
import Skeleton from "@/components/ui/skeleton/Skeleton";

export const guideGrid="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3";
export function GuideGridSkeleton({count=5,related=false}:{count?:number;related?:boolean}){
 return <section role="status" aria-busy="true" data-skeleton={related?"related-guides":"guide-grid"} className={related?"grid gap-3 md:grid-cols-2":guideGrid}>
  <span className="sr-only">{related?"Loading related guides":"Loading stone guides"}</span>
  {Array.from({length:count},(_,i)=><div key={i} aria-hidden="true" className="flex flex-col bg-white rounded-4xl p-6 md:p-8 gap-5 min-h-64">
   <Skeleton className="w-full aspect-[2/1] rounded-2xl"/>
   <div className="flex items-center justify-between"><Skeleton className="h-8 w-36 rounded-full"/><Skeleton className="h-9 w-10 rounded-xl"/></div>
   <div className="space-y-2"><Skeleton className="h-8 w-11/12 rounded"/><Skeleton className="h-8 w-3/4 rounded"/><Skeleton className="h-8 w-1/2 rounded"/></div>
   <div className="space-y-2"><Skeleton className="h-4 w-full rounded"/><Skeleton className="h-4 w-4/5 rounded"/><Skeleton className="h-4 w-3/5 rounded"/></div>
   <div className="flex items-center justify-between mt-auto"><Skeleton className="h-5 w-24 rounded"/><Skeleton className="h-6 w-6 rounded"/></div>
  </div>)}
 </section>;
}
export default function GuideListShell({children}:{children:React.ReactNode}){
 return <main className="flex flex-col gap-3">
  <section className="rounded-4xl bg-white py-12 sm:py-20 px-6 sm:px-12 lg:px-20 grid md:grid-cols-[1.65fr_1fr] md:items-end gap-8">
   <div><p className="text-sm uppercase tracking-[.22em] text-neutral-600 mb-5">The stone journal</p><h1 className="text-[clamp(3rem,8vw,8rem)] font-thin tracking-tight leading-[.95]">Before you<br/> choose stone.</h1></div>
   <div><p className="text-lg md:text-xl text-neutral-700 leading-relaxed mb-5">From a first sample to a finished space. Learn how to compare materials, plan your order and keep the surface looking its best.</p><Link href="/catalogue" className="inline-flex bg-black rounded-full px-6 py-3 text-white font-medium hover:bg-neutral-800">Explore the catalogue</Link></div>
  </section>
  {children}
  <section className="rounded-4xl bg-[#D9D9D9] p-6 sm:p-12 flex flex-col sm:flex-row sm:items-center gap-6 justify-between"><div><h2 className="text-3xl sm:text-5xl font-thin">Have a project in mind?</h2><p className="mt-3 text-neutral-700">Tell us your application, dimensions and preferences.</p></div><Link className="rounded-full bg-black px-7 py-4 text-white shrink-0 text-center hover:bg-neutral-800" href="/#inquire">Send an inquiry</Link></section>
 </main>;
}
