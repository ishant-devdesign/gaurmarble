"use client";
import { Check, Minus } from "lucide-react";
import { useEffect, useRef, type ComponentPropsWithoutRef } from "react";

type Props=Omit<ComponentPropsWithoutRef<"input">,"type"|"className"> & {indeterminate?:boolean};
export default function StyledCheckbox({indeterminate=false,...props}:Props) {
  const input=useRef<HTMLInputElement>(null);
  useEffect(()=>{if(input.current)input.current.indeterminate=indeterminate;},[indeterminate]);
  return <span className="relative mt-0.5 h-5 w-5 shrink-0">
    <input {...props} ref={input} type="checkbox" className="peer h-5 w-5 cursor-pointer appearance-none rounded-md border border-input-border bg-white checked:bg-black checked:border-black indeterminate:bg-black indeterminate:border-black focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-60 motion-safe:transition-colors"/>
    <Check aria-hidden="true" strokeWidth={3} className="pointer-events-none absolute inset-1 h-3 w-3 scale-75 text-white opacity-0 peer-checked:scale-100 peer-checked:opacity-100 peer-indeterminate:opacity-0 motion-safe:transition-all"/>
    <Minus aria-hidden="true" strokeWidth={3} className="pointer-events-none absolute inset-1 h-3 w-3 text-white opacity-0 peer-indeterminate:opacity-100"/>
  </span>;
}
