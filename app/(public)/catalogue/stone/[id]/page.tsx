import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { ArrowLeft, ArrowRight, ImageOff } from "lucide-react";
import { getPublishedStone, getPublishedStonePage } from "@/lib/db/public-stones";
import { safeJsonLd, stoneDescription, stonePath } from "@/lib/catalogue/public-stone";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";
const load = cache(getPublishedStone);
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({params}:Props):Promise<Metadata>{
  const {id}=await params;
  const stone=await load(id);
  if(!stone)return {title:"Stone not found | Gaur Marble & Granite",robots:{index:false,follow:true}};
  const title=`${stone.name} | Gaur Marble & Granite`;
  const description=stoneDescription(stone).slice(0,300);
  const url=SITE_URL+stonePath(stone.id);
  const images=stone.image_url?[{url:stone.image_url,alt:stone.name}]:[{url:"/og-image.jpg",alt:"Gaur Marble & Granite"}];
  return {title,description,alternates:{canonical:url},openGraph:{title,description,url,siteName:"Gaur Marble & Granite",type:"website",images},twitter:{card:"summary_large_image",title,description,images:images.map(image=>image.url)}};
}

export default async function StonePage({params}:Props){
  const {id}=await params;
  const stone=await load(id);
  if(!stone)notFound();
  if(id!==stone.id.toLowerCase())permanentRedirect(stonePath(stone.id));
  const url=SITE_URL+stonePath(stone.id);
  const groups = new Map<string,string[]>();
  for(const tag of stone.tags)groups.set(tag.group.name,[...(groups.get(tag.group.name)??[]),tag.name]);
  const related=await getPublishedStonePage(4).then(page=>page.entries.filter(item=>item.id!==stone.id).slice(0,3)).catch(()=>[]);
  const schema={"@context":"https://schema.org","@graph":[
    {"@type":"BreadcrumbList",itemListElement:[{"@type":"ListItem",position:1,name:"Home",item:SITE_URL},{"@type":"ListItem",position:2,name:"Stone catalogue",item:SITE_URL+"/catalogue"},{"@type":"ListItem",position:3,name:stone.name,item:url}]},
    {"@type":"Product","@id":url+"#stone",url,name:stone.name,description:stoneDescription(stone),sku:stone.serial_number,...(stone.image_url?{image:stone.image_url}:{}),additionalProperty:[...groups].map(([name,values])=>({"@type":"PropertyValue",name,value:values.join(", ")}))}
  ]};
  return <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-2 py-6">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd(schema)}}/>
    <nav aria-label="Breadcrumb" className="flex flex-wrap gap-2 text-sm text-neutral-600"><Link href="/">Home</Link><span aria-hidden="true">/</span><Link href="/catalogue">Catalogue</Link><span aria-hidden="true">/</span><span aria-current="page">{stone.name}</span></nav>
    <Link href="/catalogue" className="flex w-fit items-center gap-2 rounded-full border border-badge-border px-5 py-3 hover:bg-card-background"><ArrowLeft size={18}/> All stones</Link>
    <article className="grid gap-4 lg:grid-cols-2">
      <div className="aspect-square overflow-hidden rounded-4xl bg-card-background">
        {stone.image_url?<img src={stone.image_url} alt={stone.name+" stone surface"} width={1024} height={1024} fetchPriority="high" className="h-full w-full object-cover"/>:<div className="flex h-full items-center justify-center gap-2"><ImageOff/> Image unavailable</div>}
      </div>
      <div className="flex flex-col justify-center gap-6 rounded-4xl bg-card-background p-6 md:p-10">
        <p className="text-sm font-medium uppercase tracking-widest text-neutral-600">Stone reference #{stone.serial_number}</p>
        <h1 className="break-words text-4xl font-thin md:text-6xl">{stone.name}</h1>
        {stone.description&&<p className="whitespace-pre-line text-lg text-neutral-700">{stone.description}</p>}
        {groups.size>0&&<section><h2 className="mb-4 text-xl font-medium">Stone details</h2><dl className="grid gap-2">{[...groups].map(([name,values])=><div key={name} className="flex flex-wrap justify-between gap-3 border-b border-badge-border py-2"><dt className="text-neutral-600">{name}</dt><dd className="font-medium">{[...new Set(values)].join(" · ")}</dd></div>)}</dl></section>}
        <p className="text-sm text-neutral-600">Contact us for current availability, exact specifications and a quote. Refer to stone #{stone.serial_number} when enquiring.</p>
        <Link href={`/catalogue?stone=${encodeURIComponent(stone.id)}`} className="flex w-fit items-center gap-4 rounded-full bg-black px-6 py-4 font-medium text-white hover:bg-neutral-800">Shortlist and inquire <ArrowRight size={18}/></Link>
      </div>
    </article>
    {related.length>0&&<section className="flex flex-col gap-4"><h2 className="text-3xl font-thin">Explore more stones</h2><div className="grid gap-3 sm:grid-cols-3">{related.map(item=><Link key={item.id} href={stonePath(item.id)} className="flex flex-col gap-3 rounded-3xl bg-card-background p-3 hover:shadow-md">{item.image_url&&<img src={item.image_url} alt={item.name+" stone surface"} width={512} height={512} loading="lazy" decoding="async" className="aspect-square w-full rounded-2xl object-cover"/>}<span className="px-1 pb-2 text-lg font-medium">{item.name}</span></Link>)}</div></section>}
  </main>;
}
