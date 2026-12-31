import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, MapPin, Phone, Mail } from "lucide-react";
import Header from "@/components/ui/Header";
import ContactForm from "@/components/public/home/ContactForm";
import { pageMetadata } from "@/lib/seo";
import { business } from "@/lib/business";
export const metadata:Metadata=pageMetadata("/contact");
export default function ContactPage(){
 return <><Header variant="contact"/><main className="flex flex-col gap-3">
  <section className="rounded-4xl bg-card-background px-6 py-12 sm:px-14 sm:py-20 grid gap-8 lg:grid-cols-[1.5fr_1fr] lg:items-end">
    <div><p className="mb-5 text-sm uppercase tracking-[.2em] text-neutral-600">Gaur Marble & Granite · Faridabad</p><h1 className="text-[clamp(3rem,8vw,7rem)] font-thin leading-none tracking-tight">Let's talk<br/> about stone.</h1></div>
    <p className="text-xl text-neutral-700 leading-relaxed">Share your project, approximate dimensions, material preferences or catalogue references. Ask about current availability and pricing before finalising your selection.</p>
  </section>
  <section className="grid gap-3 lg:grid-cols-[1fr_1.4fr] items-start">
    <div className="rounded-4xl bg-card-background p-6 sm:p-9 space-y-6">
      <div><h2 className="text-3xl font-light">Visit or get in touch</h2><p className="mt-2 text-sm text-neutral-600">Please call ahead to confirm availability and showroom hours before travelling.</p></div>
      <div className="rounded-3xl bg-background p-5 space-y-3"><MapPin size={23}/><p className="font-medium">{business.locality}</p><a href={business.mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex gap-2 items-center px-4 py-3 rounded-full bg-black text-white hover:bg-accent">Open in Google Maps <ArrowUpRight size={17}/></a></div>
      <a href={"tel:"+business.phone} data-gaur-contact="phone" data-gaur-contact-placement="inquire" className="flex items-center gap-3 rounded-3xl border border-input-border p-5 hover:bg-background"><Phone size={22}/><span>{business.displayPhone}</span></a>
      <a href={"mailto:"+business.email} data-gaur-contact="email" data-gaur-contact-placement="inquire" className="flex items-center gap-3 rounded-3xl border border-input-border p-5 hover:bg-background break-all"><Mail size={22} className="shrink-0"/><span>{business.email}</span></a>
      <Link href="/catalogue" className="inline-flex gap-2 underline underline-offset-4">Browse the stone catalogue before your inquiry <ArrowUpRight size={17}/></Link>
    </div>
    <div id="inquire" className="scroll-mt-24"><ContactForm/></div>
  </section>
  <section className="rounded-4xl bg-[#D9D9D9] p-6 sm:p-10"><h2 className="text-3xl font-light mb-3">Not sure what to share?</h2><p className="text-neutral-700 mb-4">Our guides cover choosing stone, comparing finishes, and calculating an initial area estimate for your quotation.</p><Link href="/guides" className="rounded-full bg-white px-5 py-3 inline-block">Browse stone guides <ArrowUpRight className="inline-block" size={17}/></Link></section>
 </main></>;
}
