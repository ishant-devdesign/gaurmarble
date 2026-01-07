"use client";

export default function StepTagsSkeleton() {
  return (
    <div className="space-y-8 h-full overflow-y-auto animate-pulse">
      <h2 className="text-5xl font-thin">Tags</h2>

      {Array.from({ length: 4 }).map((_, groupIdx) => (
        <div key={groupIdx} className="space-y-3">
          {/* Group header */}
          <div className="flex items-center gap-3 py-1">
            <div className="h-6 w-6 rounded-full bg-gray-300" />
            <div className="h-5 w-32 rounded-full bg-gray-300" />
          </div>

          {/* Tags */}
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 6 }).map((_, tagIdx) => (
              <div key={tagIdx} className="h-8 w-20 rounded-full bg-gray-200" />
            ))}

            {/* Add button placeholder */}
            <div className="h-8 w-8 rounded-full bg-gray-200" />
          </div>
        </div>
      ))}
    </div>
  );
}
