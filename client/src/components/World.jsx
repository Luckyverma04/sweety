import { findArt } from '../art.js';

const TIMES = ['day', 'night'];

// The world behind the whole app. Day and night lie on top of each other, and the night fades in
// with the sunset (sky.css). A veil in the colour of the page keeps every word easy to read.
export default function World() {
  return (
    <div className="world" aria-hidden="true">
      {TIMES.map((time) => (
        <picture key={time} className={`world-${time}`}>
          {findArt(`world-${time}-phone`) && (
            <source media="(max-width: 47.99rem)" srcSet={findArt(`world-${time}-phone`)} />
          )}
          <img src={findArt(`world-${time}`)} alt="" fetchPriority="low" decoding="async" />
        </picture>
      ))}
    </div>
  );
}
