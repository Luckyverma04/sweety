import { SLOT_ICONS, SLOTS } from '../slots.js';
import { CURVE, POINTS } from './dayCurve.js';

// A quiet sky of dots, after the Dot Pattern of Magic UI (MIT), without its animation.
function DotPattern() {
  return (
    <svg className="absolute inset-0 size-full text-art-dot/25">
      <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse">
        <circle cx="12" cy="12" r="1" fill="currentColor" />
      </pattern>
      <rect width="100%" height="100%" fill="url(#dots)" />
    </svg>
  );
}

// The picture on Login and Register: a day as a hill, with its 4 moments. The day opens once from
// left to right, and the moments appear on it one after the other.
export default function DayArt() {
  return (
    <div className="absolute inset-0" aria-hidden="true">
      <DotPattern />
      <div className="absolute inset-x-0 bottom-0 h-3/5 md:aspect-4/3 md:h-auto">
        <svg
          className="size-full animate-open overflow-visible"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <path
            d={CURVE}
            className="fill-art-hill stroke-art-dot stroke-2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {SLOTS.map((slot, index) => {
          const Icon = SLOT_ICONS[slot];
          return (
            <span
              key={slot}
              style={{ ...POINTS[index], animationDelay: `${150 + index * 250}ms` }}
              className="absolute -mt-6 -ml-6 grid size-12 animate-pop place-items-center rounded-full bg-art-dot text-art"
            >
              <Icon className="size-6" />
            </span>
          );
        })}
      </div>
    </div>
  );
}
