"use client";

import { getTagGroupIcon } from "@/lib/constants/icons";
import { Hash } from "lucide-react";

type PreviewTag = {
  id: string;
  name: string;
  group: {
    icon: string;
  };
};

type EntryPreviewProps = {
  serialNumber: string;
  name: string;
  description: string;
  imageUrl: string | null;
  tags?: PreviewTag[] | null;
};

export default function EntryPreview({
  serialNumber,
  name,
  description,
  imageUrl,
  tags,
}: EntryPreviewProps) {
  return (
    <div className="flex flex-col max-w-sm bg-card-background text-foreground p-2 rounded-4xl w-full h-fit">
      {/* Image */}
      <div className="relative aspect-square overflow-hidden rounded-3xl bg-gray-100">
        {imageUrl ? (
          <img
            src={imageUrl ?? "/image-placeholder.svg"}
            title="Image Preview"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-gray-400">
            No image
          </div>
        )}
        <span className="absolute flex justify-center items-center font-medium text-sm bg-white/60 backdrop-blur-sm rounded-full pl-1 pr-3 py-1 w-fit z-10 top-4 left-4">
          <Hash className="h-4" />
          {serialNumber || "Serial"}{" "}
        </span>
      </div>

      {/* Content */}
      <div className="flex flex-col gap-2 p-1 pt-3">
        <div className="font-semibold text-2xl">{name || "Entry name"}</div>

        <div className="text-md text-gray-600">
          {description || "Description"}
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-1 pt-2">
          {tags === null ? (
            <span className="text-sm text-gray-400">Tags will appear here</span>
          ) : tags && tags.length > 0 ? (
            Object.values(
              tags.reduce<Record<string, { icon: string; names: string[] }>>(
                (acc, tag) => {
                  const key = tag.group.icon;

                  if (!acc[key]) {
                    acc[key] = {
                      icon: tag.group.icon,
                      names: [],
                    };
                  }

                  acc[key].names.push(tag.name);
                  return acc;
                },
                {},
              ),
            ).map((group, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 bg-badge-background border border-badge-border rounded-full px-3 py-1 text-md"
              >
                {getTagGroupIcon(group.icon)}
                <span>{group.names.join(" · ")}</span>
              </div>
            ))
          ) : null}
        </div>
      </div>
    </div>
  );
}
