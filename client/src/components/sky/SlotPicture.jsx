import { useId } from 'react';

// Where the sun or moon stands in the 300 × 100 picture. All are near the middle, because a phone
// shows only the middle. The narrowest one shows less, and sky.css moves them closer there. A wide
// card cuts the top, so none stands high.
const DISCS = {
  morning_fasting: { cx: 150, cy: 58 },
  after_breakfast: { cx: 122, cy: 44 },
  after_lunch: { cx: 170, cy: 40 },
  after_dinner: { cx: 178, cy: 42 },
};

const FAR_HILL = 'M0 66c40-14 70-20 110-8s60 12 100 0 60-8 90 2';
const NEAR_HILL = 'M0 82c60-14 110-6 160 2s90 4 140-8';
const LINE = 'M0 90c60-14 110-6 160 2s90 4 140-8';

const BOX = { viewBox: '0 0 300 100', preserveAspectRatio: 'xMidYMax slice' };

// The valley at the hour of one slot. Without a reading it is only an outline, and the colours
// fade in once there is one. It never depends on the value, so it cannot judge a reading.
export default function SlotPicture({ slot, isRecorded = false, className = '' }) {
  const skyId = useId();
  const { cx, cy } = DISCS[slot];

  return (
    <div
      className={`slot-picture ${className}`}
      data-slot={slot}
      data-recorded={isRecorded}
      aria-hidden="true"
    >
      <svg {...BOX} fill="var(--color-quiet)" stroke="var(--color-line-strong)" strokeWidth="1.25">
        <circle
          className="slot-disc"
          cx={cx}
          cy={cy}
          r="15"
          fill="none"
          strokeDasharray="3 4"
        />
        <path d={`${FAR_HILL}V101H0Z`} />
        <path d={`${NEAR_HILL}V101H0Z`} />
      </svg>
      <svg {...BOX} className="slot-colours">
        <linearGradient id={skyId} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="var(--top)" />
          <stop offset="0.8" stopColor="var(--bottom)" />
        </linearGradient>
        <path fill={`url(#${skyId})`} d="M0 0H300V100H0Z" />
        <g className="slot-disc">
          <circle cx={cx} cy={cy} r="30" fill="var(--disc)" opacity="0.25" />
          <circle cx={cx} cy={cy} r="15" fill="var(--disc)" />
        </g>
        <path fill="var(--back)" d={`${FAR_HILL}V100H0Z`} />
        <path fill="var(--fore)" d={`${NEAR_HILL}V100H0Z`} />
        <path fill="none" stroke="#fff" opacity="0.3" d={LINE} />
      </svg>
    </div>
  );
}
