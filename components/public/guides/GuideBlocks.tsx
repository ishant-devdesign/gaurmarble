import type { GuideBlock } from "@/lib/guides/types";
import { safeGuideImage, safeGuideLink, safeGuideVideo } from "@/lib/guides/links";

type Photo = { src: string; alt: string; caption?: string; width?: number; height?: number };
function GuideImage({ src, alt, caption, width, height }: Photo) {
  const safe = safeGuideImage(src);
  if (!safe) return null;
  return <figure className="space-y-2">
    {/* eslint-disable-next-line @next/next/no-img-element -- approved owned media, preserve uploaded aspect ratio */}
    <img src={safe} alt={alt} width={width} height={height} loading="lazy" className="w-full max-h-[620px] object-contain bg-neutral-100 rounded-3xl" />
    {caption && <figcaption className="text-sm text-neutral-600">{caption}</figcaption>}
  </figure>;
}

export function GuideBlocks({ blocks }: { blocks: GuideBlock[] }) {
  return <div className="flex flex-col gap-5 text-base sm:text-lg leading-relaxed text-neutral-700">
    {blocks.map((block, index) => {
      switch (block.type) {
        case "heading": return block.level === 3
          ? <h3 key={index} className="mt-3 text-xl sm:text-2xl font-medium text-black">{block.text}</h3>
          : <h2 key={index} className="mt-7 text-2xl sm:text-4xl font-light tracking-tight text-black">{block.text}</h2>;
        case "paragraph": return <p key={index} className="whitespace-pre-line">{block.text}</p>;
        case "list": {
          const List = block.ordered ? "ol" : "ul";
          return <List key={index} className={(block.ordered ? "list-decimal" : "list-disc") + " space-y-2 pl-6"}>
            {block.items.map((item, i) => <li key={i}>{item}</li>)}
          </List>;
        }
        case "checklist": return <ul key={index} className="space-y-3">{block.items.map((item, i) => <li key={i} className="flex gap-3"><span aria-hidden className="shrink-0 w-5 h-5 mt-1 border border-neutral-600 rounded-md" />{item}</li>)}</ul>;
        case "callout": return <aside key={index} className="bg-neutral-100 rounded-3xl p-5 sm:p-8 border border-neutral-200"><p className="text-xs tracking-widest uppercase text-neutral-600">Worth knowing</p><h3 className="text-xl font-medium text-black mt-3 mb-2">{block.title}</h3><p>{block.text}</p></aside>;
        case "quote": return <blockquote key={index} className="border-l-2 border-black pl-5 text-xl sm:text-2xl font-light text-black"><p>{block.text}</p>{block.attribution && <cite className="block text-sm text-neutral-600 mt-3 not-italic">{block.attribution}</cite>}</blockquote>;
        case "table": return <div key={index} className="overflow-x-auto rounded-2xl border border-neutral-200"><table className="w-full text-sm sm:text-base text-left"><thead className="bg-neutral-100 text-black"><tr>{block.headers.map((h,i)=><th scope="col" key={i} className="p-4 min-w-28">{h}</th>)}</tr></thead><tbody>{block.rows.map((row,i)=><tr key={i} className="border-t border-neutral-200 align-top">{row.map((cell,j)=><td key={j} className="p-4 min-w-28">{cell}</td>)}</tr>)}</tbody></table></div>;
        case "image": return <GuideImage key={index} {...block} />;
        case "gallery": return <div key={index} className="grid grid-cols-1 sm:grid-cols-2 gap-4">{block.images.map((image,i)=><GuideImage key={i} {...image} />)}</div>;
        case "accordion": return <div key={index} className="rounded-2xl border border-neutral-200 divide-y divide-neutral-200">{block.items.map((item,i)=><details key={i} className="p-4"><summary className="cursor-pointer font-medium text-black">{item.title}</summary><p className="mt-3 whitespace-pre-line">{item.text}</p></details>)}</div>;
        case "two-columns": return <div key={index} className="grid gap-5 md:grid-cols-2"><p className="whitespace-pre-line">{block.left}</p><p className="whitespace-pre-line">{block.right}</p></div>;
        case "metric": return <div key={index} className="rounded-3xl bg-neutral-100 p-6"><p className="text-4xl sm:text-5xl font-thin text-black">{block.value}</p><p className="font-medium">{block.label}</p>{block.detail && <p className="text-sm mt-2">{block.detail}</p>}</div>;
        case "timeline": return <ol key={index} className="border-l border-neutral-300 pl-5 space-y-5">{block.items.map((item,i)=><li key={i}><p className="text-black font-medium">{item.title}</p><p className="mt-1">{item.text}</p></li>)}</ol>;
        case "stepper": return <ol key={index} className="space-y-4">{block.items.map((item,i)=><li key={i} className="grid grid-cols-[2.75rem_1fr] gap-3 items-start"><span className="h-10 w-10 grid place-items-center rounded-full bg-black text-white font-medium" aria-hidden="true">{i+1}</span><div className="rounded-2xl bg-neutral-100 px-4 py-3"><h3 className="text-lg font-medium text-black">{item.title}</h3><p className="mt-1 whitespace-pre-line">{item.text}</p></div></li>)}</ol>;
        case "video": { const src=safeGuideVideo(block.src);return src?<figure key={index} className="space-y-2"><video src={src} controls preload="metadata" aria-label={block.title} className="w-full rounded-3xl bg-black max-h-[620px]"/><figcaption className="text-sm text-neutral-600"><strong>{block.title}</strong>{block.caption&&<span> — {block.caption}</span>}</figcaption></figure>:null; }
        case "divider": return <hr key={index} className="border-neutral-200 my-2"/>;
        case "link": { const href = safeGuideLink(block.href); return href ? <p key={index}><a className="underline underline-offset-4 hover:text-black" href={href}>{block.label}</a></p> : null; }
        default: return null;
      }
    })}
  </div>;
}
