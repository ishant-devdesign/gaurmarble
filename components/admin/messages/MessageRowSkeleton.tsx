export function MessageRowSkeleton() {
  return (
    <div className="flex gap-3 items-center px-3 py-2 animate-pulse">
      {/* Checkbox skeleton (matches AnimatedCheckbox wrapper) */}
      <div className="aspect-square rounded-full">
        <div className="h-5 w-5 rounded-md bg-gray-200" />
      </div>

      {/* Sender / meta */}
      <div className="flex-1">
        <div className="flex justify-between items-start">
          <div className="truncate space-y-2">
            {/* name */}
            <div className="h-4 w-32 bg-gray-200 rounded" />
            {/* email */}
            <div className="h-3 w-48 bg-gray-300 rounded" />
          </div>

          {/* timestamp */}
          <div className="h-3 w-12 bg-gray-300 rounded" />
        </div>
      </div>
    </div>
  );
}
