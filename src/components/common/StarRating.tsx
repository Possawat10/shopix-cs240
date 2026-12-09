import { Star } from 'lucide-react';

interface StarRatingProps {
  rating: number;
  size?: number;
  showValue?: boolean;
}

export function StarRating({
  rating,
  size = 14,
  showValue = false,
}: StarRatingProps) {
  const rounded = Math.round(rating);

  return (
    <div
      className="inline-flex items-center gap-0.5"
      aria-label={`คะแนน ${rating.toFixed(1)} จาก 5`}
    >
      {[1, 2, 3, 4, 5].map((starIndex) => {
        const isFilled = starIndex <= rounded;
        return (
          <Star
            key={starIndex}
            size={size}
            className={
              isFilled
                ? 'fill-[#F9A8D4] text-[#F9A8D4]'
                : 'fill-zinc-700 text-zinc-700'
            }
          />
        );
      })}
      {showValue && (
        <span className="ml-1 text-xs font-semibold text-zinc-300">
          {rating.toFixed(1)}
        </span>
      )}
    </div>
  );
}
