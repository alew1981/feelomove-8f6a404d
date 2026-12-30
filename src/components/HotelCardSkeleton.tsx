import { Skeleton } from "@/components/ui/skeleton";

/**
 * HotelCardSkeleton - misma forma que la tarjeta de hotel (foto 4:3 + datos + botón) para que no salte la página
 */
const HotelCardSkeleton = () => {
  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden w-full">
      <Skeleton className="aspect-[4/3] w-full rounded-none" shimmer />
      <div className="p-3.5 space-y-2.5">
        <div className="flex gap-1.5">
          <Skeleton className="h-7 w-24 rounded-full" shimmer />
          <Skeleton className="h-7 w-28 rounded-full" shimmer />
        </div>
        <Skeleton className="h-3 w-32" shimmer />
        <Skeleton className="h-7 w-28" shimmer />
        <Skeleton className="h-12 w-full rounded-xl" shimmer />
      </div>
    </div>
  );
};

export default HotelCardSkeleton;
