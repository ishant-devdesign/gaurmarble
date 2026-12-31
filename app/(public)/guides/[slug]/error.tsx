"use client";
import Link from "next/link";

export default function GuideError({reset}:{error:Error&{digest?:string};reset:()=>void}){
 return <main className="rounded-4xl bg-white px-6 sm:px-12 py-12 space-y-4">
  <h1 className="text-4xl font-thin">This guide is temporarily unavailable.</h1>
  <p role="alert" className="text-neutral-700">Please try again, or return to all stone guides.</p>
  <div className="flex flex-wrap gap-2">
   <button type="button" onClick={reset} className="rounded-full bg-black text-white px-6 py-3">Try again</button>
   <Link href="/guides" className="rounded-full border border-neutral-200 px-6 py-3">All stone guides</Link>
  </div>
 </main>
}
