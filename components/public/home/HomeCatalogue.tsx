import Link from "next/link";
import CustomButton from "../../ui/CustomButton";
import { getPublishedStonePage } from "@/lib/db/public-stones";
import { stonePath } from "@/lib/catalogue/public-stone";

export default async function HomeCatalogue() {
  const stones = await getPublishedStonePage(4).then(page=>page.entries).catch(()=>[]);
  return (
    <section className="flex flex-col items-center w-full gap-6 py-12">
      <div className="flex flex-col w-full">
        <p className="text-md md:text-xl font-bold text-accent">Catalogue</p>
        <h2 className="text-4xl md:text-6xl font-thin">The Stone Library.</h2>
      </div>
      <div className="w-full flex flex-col gap-3">
        {stones.length>0?<div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          {stones.map(stone=><Link href={stonePath(stone.id)} key={stone.id} className="group flex min-h-48 aspect-[3/4] rounded-4xl relative overflow-hidden bg-card-background focus-visible:ring-2 focus-visible:ring-accent">
            {stone.image_url&&<img src={stone.image_url} alt={stone.name+" stone surface"} width={512} height={512} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-105"/>}
            <span className="absolute bottom-4 left-4 right-4 w-fit max-w-[calc(100%-2rem)] break-words backdrop-blur-sm bg-white/80 px-5 py-2 rounded-full font-medium">{stone.name}</span>
          </Link>)}
        </div>:<p className="bg-card-background rounded-4xl p-8 text-lg">Browse our stone catalogue to explore marble and granite, compare materials and request a quote.</p>}
        <CustomButton className="self-end bg-white" href="/catalogue">See the complete collection</CustomButton>
      </div>
    </section>
  );
}
