"use client";
import { Check } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";

export default function StyledCheckbox(props: Omit<ComponentPropsWithoutRef<"input">,"type"|"className">) {
  return <span className="relative mt-0.5 h-5 w-5 shrink-0">
    <input {...props} type="checkbox" className="peer h-5 w-5 cursor-pointer appearance-none rounded-md border border-input-border bg-white checked:bg-black checked:border-black focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-60 motion-safe:transition-colors"/>
    <Check aria-hidden="true" strokeWidth={3} className="pointer-events-none absolute inset-1 h-3 w-3 scale-75 text-white opacity-0 peer-checked:scale-100 peer-checked:opacity-100 motion-safe:transition-all"/>
  </span>;
}
