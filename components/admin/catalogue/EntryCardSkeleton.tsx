export function EntryCardSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-badge-border p-2 md:p-3 bg-card-background animate-pulse">
      {/* Top section */}
      <div className="flex flex-col md:flex-row gap-1 md:gap-4">
        {/* Image block (blur container equivalent) */}
        <div className="relative rounded-2xl overflow-hidden">
          {/* blurred bg placeholder */}
          <div className="absolute inset-0 bg-gray-200 blur-xl scale-110" />
          <div className="absolute inset-0 bg-white/40" />

          {/* foreground image placeholder */}
          <div className="relative z-10 p-2">
            <div className="w-52 mx-auto aspect-square rounded-xl bg-gray-200" />
          </div>
        </div>

        {/* Content */}
        <div className="flex flex-col justify-between gap-1 md:gap-2 flex-1">
          <div className="flex flex-col gap-1 md:gap-2">
            {/* Serial + actions row */}
            <div className="flex justify-between items-center gap-2">
              <div className="h-6 w-24 rounded-full bg-gray-200" />

              <div className="flex gap-2 h-9">
                <div className="h-full w-16 rounded-full bg-gray-200" />
                <div className="h-full w-16 rounded-full bg-gray-200" />
              </div>
            </div>

            {/* Title */}
            <div className="h-6 md:h-7 w-2/3 rounded-md bg-gray-200" />

            {/* Description */}
            <div className="h-4 w-full rounded-md bg-gray-200" />
            <div className="h-4 w-5/6 rounded-md bg-gray-200" />
          </div>
        </div>
      </div>

      {/* Tags section */}
      <div className="flex flex-wrap gap-1 md:gap-3">
        <div className="h-7 w-28 rounded-2xl bg-gray-200" />
        <div className="h-7 w-36 rounded-2xl bg-gray-200" />
        <div className="h-7 w-24 rounded-2xl bg-gray-200" />
      </div>
    </div>
  );
}
