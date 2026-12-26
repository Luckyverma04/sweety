import { findArt } from '../../art.js';
import { TIMES as LAND_TIMES, useTimesToLoad } from '../../hooks/useTimesToLoad.js';
import { STAR_GROUPS } from './stars.js';

const TIMES = ['dusk', 'day', 'night'];

// Where the 3 clouds stand, in a box of 1600 by 900: left edge, top, width, and which way round.
const CLOUDS = [
  { x: 170, y: 225, width: 340, className: 'sky-cloud-left' },
  { x: 1030, y: 185, width: 270 },
  { x: 640, y: 385, width: 210, isTurned: true },
];

// One soft rendered cloud, placed 3 times. The night one is loaded as the mountains are.
function Clouds({ times }) {
  return (
    <svg className="sky-clouds" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
      {times.map((time) => (
        <g key={time} className={`sky-clouds-${time}`}>
          {CLOUDS.map(({ x, y, width, className, isTurned }) => (
            <g key={x} className={className}>
              <image
                href={findArt(time === 'night' ? 'cloud-night' : 'cloud')}
                x={isTurned ? -x - width : x}
                y={y}
                width={width}
                height={(width * 220) / 480}
                transform={isTurned ? 'scale(-1 1)' : undefined}
              />
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}

// Pale seas of no particular shape, and a soft shadow on one side.
function Moon() {
  return (
    <div className="sky-moon">
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="50" fill="#eef1f8" />
        <path
          fill="#cfd6e8"
          opacity="0.7"
          d="M22 30c8-12 24-14 30-6s-2 14-10 16-4 12-12 12-14-12-8-22ZM56 46c10-6 24-2 26 8s-8 22-20 20-6-10-10-16 0-10 4-12Z"
        />
        <path fill="#7f8db8" opacity="0.45" d="M50 0A50 50 0 0 0 50 100A64 64 0 0 1 50 0" />
      </svg>
    </div>
  );
}

// The mountains of one time of day. They are transparent above the horizon, so the sun and moon
// set behind them.
function Mountains({ time }) {
  const phone = findArt(`hero-${time}-phone`);
  return (
    <picture className={`sky-mountains-${time}`}>
      {phone && <source media="(max-width: 39.99rem)" srcSet={phone} />}
      <img src={findArt(`hero-${time}`)} alt="" fetchPriority="high" />
    </picture>
  );
}

// The sky and the land behind the words of a .sky-frame. It is only a picture, so screen readers
// skip all of it. sky.css places and animates the layers, from back to front: the sky and stars,
// the sun and moon, the clouds and the mountains. rises: the sun comes up once.
export default function Sky({ rises = false }) {
  const toLoad = useTimesToLoad();
  const landTimes = LAND_TIMES.filter((time) => toLoad.includes(time));

  return (
    <div className="sky" aria-hidden="true">
      {/* Dusk lies under day and night, and shows by itself when the day fades. */}
      {TIMES.map((time) => (
        <div key={time} className={`sky-air sky-${time}`} />
      ))}
      <div className="sky-stars">
        {STAR_GROUPS.map((stars, group) => (
          <svg
            key={group}
            className={`sky-stars-${group + 1}`}
            viewBox="0 0 1600 900"
            preserveAspectRatio="xMidYMin slice"
            fill="#eaf0ff"
          >
            {stars.map(([x, y, radius, opacity]) => (
              <circle key={`${x} ${y}`} cx={x} cy={y} r={radius} opacity={opacity} />
            ))}
          </svg>
        ))}
      </div>
      <div className="sky-path" />
      {/* The sun and the moon sit on opposite sides of one wheel: half a turn is a sunset. */}
      <div className="sky-wheel">
        <div className={rises ? 'sky-rise' : undefined}>
          <div className="sky-sun" />
          <Moon />
        </div>
      </div>
      <Clouds times={landTimes} />
      <div className="sky-mountains">
        {landTimes.map((time) => (
          <Mountains key={time} time={time} />
        ))}
      </div>
    </div>
  );
}
