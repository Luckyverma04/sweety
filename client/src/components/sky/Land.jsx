import { useId } from 'react';
import Prop from './Props.jsx';

// The far and the middle ridge. Each is drawn twice: in its colour, and again filled with mist.
const FAR_RIDGE =
  'M0 612C110 590 170 540 262 520c78-16 118 44 196 46 92 2 150-92 262-98 96-4 150 84 240 92 88 8 146-60 238-58 104 2 176 74 270 78 60 2 100-14 132-24';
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

// Slim trees as [x, foot, height]: 2 on the left bank and 3 on the right one.
const TREES = [
  [196, 704, 64],
  [222, 710, 48],
  [1362, 700, 44],
  [1392, 690, 70],
  [1420, 696, 52],
];

function Tree({ x, y, height: h }) {
  return (
    <>
      <path
        d={`M${x} ${y}c${-h * 0.22} ${-h * 0.3} ${-h * 0.2} ${-h * 0.75} 0 ${-h}c${h * 0.2} ${h * 0.25} ${h * 0.22} ${h * 0.7} 0 ${h}Z`}
      />
      <path d={`M${x - 1.5} ${y - 4}h3v14h-3z`} />
    </>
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
      <g fill="var(--hill)">
        {TREES.map(([x, y, height]) => (
          <Tree key={x} x={x} y={y} height={height} />
        ))}
      </g>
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
      <Prop name={prop} />
      <path
        fill="var(--front)"
        d="M0 846c200-26 380-6 560 16 220 26 420 20 620-4 160-20 290-30 420-20V900H0Z"
      />
    </svg>
  );
}
