import Link from "next/link";
import { stonePath } from "@/lib/catalogue/public-stone";
import { getTagGroupIcon } from "@/lib/constants/icons";
import { Hash, ImageOffIcon, Plus, Check } from "lucide-react";

type TagShape = {
  id: string;
  name: string;
  group: {
    icon: string;
    name: string;
  };
};

type Props = {
  shortlisted?: boolean;
  onShortlist?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  entry: {
    id: string;
    serial_number: string;
    name: string;
    description: string | null;
    image_url: string | null;
    tags: TagShape[];
  };
};

export default function PublicEntryPreview({ entry, shortlisted, onShortlist }: Props) {
  return (
    <article data-public-stone className="flex flex-1 flex-col self-stretch min-w-0 bg-card-background text-foreground p-2 rounded-4xl w-full">
      {/* Image */}
      <div className="relative shrink-0 aspect-square overflow-hidden rounded-3xl bg-gray-100">
        {entry.image_url ? (
          <img
            src={entry.image_url}
            alt={entry.name+" stone surface"}
            width={512} height={512} loading="lazy" decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex flex-col gap-2 h-full items-center justify-center text-sm text-gray-400">
            <ImageOffIcon />
            No image
          </div>
        )}

        <span className="absolute flex items-center gap-1 font-medium text-sm bg-white/60 backdrop-blur-sm rounded-full pl-1 pr-3 py-1 w-fit z-10 top-4 left-4">
          <Hash className="h-4" />
          {entry.serial_number}
        </span>
      </div>

      <div className="flex flex-1 min-w-0 flex-col gap-2 p-1 pt-3">
        <h2 className="font-semibold text-2xl break-words"><Link href={stonePath(entry.id)} className="hover:underline focus-visible:underline">{entry.name}</Link></h2>

        {entry.description && (
          <div className="text-md text-gray-600">{entry.description}</div>
        )}

        {/* Tags */}
        {entry.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-2">
            {Object.values(
              entry.tags.reduce<
                Record<string, { icon: string; name: string; values: string[] }>
              >((acc, tag) => {
                const key = tag.group.icon;

                if (!acc[key]) {
                  acc[key] = {
                    icon: tag.group.icon,
                    name: tag.group.name,
                    values: [],
                  };
                }

                acc[key].values.push(tag.name);
                return acc;
              }, {}),
            ).map((group, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 bg-badge-background border border-badge-border rounded-full px-3 py-1 text-md"
              >
                {/* ICON WITH TOOLTIP */}
                <div className="relative group">
                  {getTagGroupIcon(group.icon)}

                  {/* Tooltip */}
                  <div
                    className="pointer-events-none absolute top-6 left-1/2 -translate-x-1/2 z-20
                whitespace-nowrap rounded-xl bg-card-background
                border border-input-border px-3 py-1.5
                text-xs text-foreground shadow-lg
                opacity-0 group-hover:opacity-100 transition"
                  >
                    {group.name}

                    {/* Arrow */}
                    <div
                      className="absolute -top-1 left-1/2 -translate-x-1/2
                  h-2 w-2 rotate-45
                  bg-card-background border-l border-t border-input-border"
                    />
                  </div>
                </div>

                <span>{group.values.join(" · ")}</span>
              </div>
            ))}
          </div>
        )}
        <Link href={stonePath(entry.id)} className="mt-1 w-fit text-sm font-medium underline underline-offset-4" aria-label={`View details for ${entry.name}`}>View stone details</Link>
        {onShortlist && <div className="mt-auto flex justify-start pt-3"><button type="button" aria-pressed={!!shortlisted} onClick={onShortlist} className={`flex w-fit items-center gap-2 rounded-full px-4 py-2.5 border text-sm font-medium motion-safe:transition-all focus-visible:ring-2 focus-visible:ring-accent ${shortlisted?"bg-black text-white border-black":"border-badge-border bg-background hover:bg-black hover:text-white"}`}>{shortlisted?<Check size={17}/>:<Plus size={17}/>} {shortlisted ? "Remove from shortlist" : "Add to shortlist"}</button></div>}
      </div>
    </article>
  );
}
