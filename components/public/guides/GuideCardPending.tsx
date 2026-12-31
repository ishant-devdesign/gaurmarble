"use client";
import {useLinkStatus} from "next/link";
import {ArrowUpRight} from "lucide-react";
export default function GuideCardPending(){
 const {pending}=useLinkStatus();
 return <span className="mt-auto flex items-center justify-between text-sm font-medium gap-2">
  <span aria-live="polite">{pending?"Opening guide…":"Read guide"}</span>
  <ArrowUpRight className="w-6 h-6 shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-1 motion-safe:group-hover:-translate-y-1" aria-hidden/>
 </span>;
}
