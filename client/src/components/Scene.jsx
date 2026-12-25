import { findArt } from '../art.js';

// Decoration only, so screen readers skip it. The page gives it its size with className, and the
// picture fills that box: nothing moves when the file arrives. At night the night picture fades in
// over the day picture, with the same number as the sun and moon (see sky.css).
export default function Scene({ name, width = 320, height = 240, fill = false, className = '' }) {
  const night = findArt(`${name}-night`);
  const picture = { alt: '', width, height, loading: 'lazy', decoding: 'async' };

  return (
    <span
      className={`scene ${fill ? '' : 'scene-whole'} ${night ? 'scene-has-night' : ''} ${className}`}
      data-scene={name}
      aria-hidden="true"
    >
      <img {...picture} src={findArt(name)} />
      {night && <img {...picture} className="scene-night" src={night} />}
    </span>
  );
}
