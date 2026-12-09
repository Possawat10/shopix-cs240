interface ProductSkeletonGridProps {
  count?: number;
}

export function ProductSkeletonGrid({ count = 10 }: ProductSkeletonGridProps) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#151318]"
        >
          <div className="skeleton aspect-square w-full rounded-none bg-[#1F1C24]" />
          <div className="space-y-2.5 p-3.5">
            <div className="skeleton h-3.5 w-full bg-[#1F1C24]" />
            <div className="skeleton h-3.5 w-2/3 bg-[#1F1C24]" />
            <div className="skeleton h-5 w-20 bg-[#1F1C24]" />
            <div className="skeleton h-8 w-full rounded-xl bg-[#1F1C24]" />
          </div>
        </div>
      ))}
    </div>
  );
}
