import { findArt } from '../art.js';
import { TIMES, useTimesToLoad } from '../hooks/useTimesToLoad.js';

// The world behind the whole app. Day and night lie on top of each other, and the night fades in
// with the sunset (sky.css). A veil in the colour of the page keeps the words easy to read.
export default function World() {
  const times = useTimesToLoad();

  return (
    <div className="world" aria-hidden="true">
      {TIMES.filter((time) => times.includes(time)).map((time) => (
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
