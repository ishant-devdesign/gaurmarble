export default function PublicEntrySkeleton() {
  return (
    <div className="flex flex-col max-w-md bg-card-background p-2 rounded-4xl w-full animate-pulse">
      {/* Image */}
      <div className="aspect-square rounded-3xl bg-gray-200" />

      <div className="flex flex-col gap-3 p-1 pt-3">
        <div className="h-6 w-3/4 rounded bg-gray-200" />
        <div className="h-4 w-full rounded bg-gray-200" />
        <div className="h-4 w-5/6 rounded bg-gray-200" />

        {/* Tags */}
        <div className="flex gap-2 pt-2">
          <div className="h-6 w-20 rounded-full bg-gray-200" />
          <div className="h-6 w-24 rounded-full bg-gray-200" />
        </div>
      </div>
    </div>
  );
}
