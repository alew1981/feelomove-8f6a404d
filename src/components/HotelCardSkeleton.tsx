import { Skeleton } from "@/components/ui/skeleton";

/**
 * HotelCardSkeleton - misma forma que la tarjeta de hotel (foto 4:3 + datos + botón) para que no salte la página
 */
const HotelCardSkeleton = () => {
  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden w-full">
      <Skeleton className="aspect-[3/2] w-full rounded-none" shimmer />
      <div className="p-3.5 space-y-2.5">
        <Skeleton className="h-7 w-28" shimmer />
        <Skeleton className="h-12 w-full rounded-xl" shimmer />
        <Skeleton className="h-11 w-full rounded-xl" shimmer />
      </div>
    </div>
  );
};

export default HotelCardSkeleton;
