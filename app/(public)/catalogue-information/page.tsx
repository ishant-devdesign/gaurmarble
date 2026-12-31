import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/ui/Header";
import { SITE_URL } from "@/lib/seo";
export const metadata:Metadata={title:"Catalogue information | Gaur Marble & Granite",description:"How to use the Gaur Marble & Granite stone catalogue and request a quotation.",alternates:{canonical:SITE_URL+"/catalogue-information"}};
export default function CatalogueInfoPage(){
 return <><Header variant="catalogue"/><main className="rounded-4xl bg-card-background px-6 py-12 sm:px-14 md:py-16"><article className="mx-auto max-w-3xl space-y-8 leading-relaxed"><header><p className="text-sm uppercase tracking-widest text-neutral-600">Gaur Marble & Granite</p><h1 className="text-5xl md:text-7xl font-thin mt-3">Catalogue information</h1></header>
 <section className="space-y-2"><h2 className="text-2xl font-medium">Natural stone varies</h2><p>Natural colour, veining and texture may vary between slabs. Lighting, camera settings and screens can change how colours appear. Use photographs and reference numbers to discuss options, and confirm the actual materials, dimensions, suitability and finish before ordering.</p></section>
 <section className="space-y-2"><h2 className="text-2xl font-medium">A shortlist is not an order</h2><p>The catalogue lets you select stones and send a quotation inquiry. No payment or purchase is made on the website. Current availability, quantity, price, delivery and any applicable terms need to be confirmed with the business.</p></section>
 <section className="space-y-2"><h2 className="text-2xl font-medium">Installation and care</h2><p>The stone guides are general information. Confirm the specific stone and manufacturer's or supplier's recommendations, and have a qualified professional assess installation requirements for your project. Contact the business with your intended application.</p></section>
 <Link className="inline-flex rounded-full bg-black text-white px-6 py-3 hover:bg-accent" href="/contact">Send an inquiry</Link>
 </article></main></>;
}
