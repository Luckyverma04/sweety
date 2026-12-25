import { useId } from 'react';
import Prop from './Props.jsx';

// The far and the middle ridge. Each is drawn twice: in its colour, and again filled with mist.
const FAR_RIDGE =
  'M0 612 170 536l52 26 90-76 92 68 66-10 126 58 130-148 76 66 50-20 118 80 100-36 138-86 104 76 70-20 218 98';
// Snow on the 3 highest peaks.
const SNOW =
  'M312 486l38 29-17-3-13 13-15-15-20 10ZM726 454l40 35-18-4-15 16-14-18-23 12ZM1200 484l37 27-17-2-12 14-13-15-19 9Z';
const MIDDLE_RIDGE =
  'M0 640c120-34 220-20 330 8 130 32 240 30 350 2 120-30 190-52 310-36 110 14 190 52 300 40 130-14 210-74 310-86';

// The sun or the moon on the water: 6 short bars, as [distance down, width, height].
const GLINTS = [
  [0, 150, 5],
  [18, 110, 5],
  [36, 130, 6],
  [56, 80, 6],
  [78, 100, 7],
  [102, 54, 7],
];

// Pines as [x, foot, size]: a group on each bank, seen by wide pictures, and one nearer the
// middle on each side, seen by narrow ones.
const PINES = [
  [176, 752, 1.5],
  [216, 766, 2.1],
  [262, 764, 1.3],
  [486, 784, 1.7],
  [520, 794, 1.2],
  [1168, 786, 1.3],
  [1330, 752, 1.6],
  [1372, 742, 2.3],
  [1422, 756, 1.7],
];

// 3 tiers of branches on a short trunk, 40 units high at size 1.
function Pine({ x, y, size }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${size})`}
      d="M0-40 9-23H5l9 14H9l10 15H2v7h-4V6h-17L-9-9h-5l9-14h-4Z"
    />
  );
}

function Ridge({ path, fill, mist }) {
  return (
    <>
      <path fill={fill} d={`${path}V900H0Z`} />
      <path fill={mist} style={{ opacity: 'var(--mist)' }} d={`${path}V700H0Z`} />
    </>
  );
}

// The valley, from back to front. It has no colours of its own: sky.css gives them, so that the
// same drawing serves the day, the dusk and the night.
export default function Land({ prop }) {
  // The page holds this drawing 3 times, so the gradient of the mist needs its own name each time.
  const mistId = useId();
  const mist = `url(#${mistId})`;

  return (
    <svg className="sky-land" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
      <linearGradient id={mistId} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.25" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#fff" />
      </linearGradient>
      <Ridge path={FAR_RIDGE} fill="var(--far)" mist={mist} />
      <path fill="var(--snow)" d={SNOW} />
      <Ridge path={MIDDLE_RIDGE} fill="var(--middle)" mist={mist} />
      <path fill="var(--lake)" d="M0 690H1600V830H0Z" />
      <g className="sky-glints" fill="var(--glint)">
        {GLINTS.map(([down, width, height]) => (
          <rect
            key={down}
            x={800 - width / 2}
            y={700 + down}
            width={width}
            height={height}
            rx="3"
          />
        ))}
      </g>
      <path
        fill="var(--bank)"
        d="M0 648c150 0 260 22 380 52 90 22 150 30 236 34-120 22-300 40-616 40ZM1600 622c-130 6-250 40-350 70-80 24-150 36-230 44 130 22 330 34 580 36Z"
      />
      <path
        fill="none"
        stroke="var(--rim)"
        strokeWidth="1.6"
        opacity="0.45"
        d="M0 672c140 2 250 20 350 44M0 698c120 0 210 12 300 28M0 724c90 0 160 6 230 14M1600 650c-120 8-220 36-310 62M1600 680c-100 6-190 26-262 44M1600 710c-80 4-140 14-200 24"
      />
      <path
        fill="var(--hill)"
        d="M0 770c170-34 330-22 480 10 190 40 330 44 520 20 190-26 370-70 600-52V900H0Z"
      />
      <path
        fill="none"
        stroke="var(--rim)"
        strokeWidth="1.6"
        opacity="0.3"
        d="M0 794c170-30 320-18 460 12 190 40 350 44 540 20 200-26 380-64 600-48M0 822c170-26 300-12 430 14 190 38 380 42 580 18 200-24 380-56 590-42"
      />
      <g fill="var(--pine)">
        {PINES.map(([x, y, size]) => (
          <Pine key={x} x={x} y={y} size={size} />
        ))}
      </g>
      <Prop name={prop} />
      <path
        fill="var(--front)"
        d="M0 846c200-26 380-6 560 16 220 26 420 20 620-4 160-20 290-30 420-20V900H0Z"
      />
    </svg>
  );
}
