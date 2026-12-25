import { useEffect, useRef, useState } from 'react';

// Draws its content only when it comes near the screen: a chart takes long to draw, and a report has
// 4. The box needs a fixed height, so nothing moves. Until then, label says what will be there.
export default function WhenNear({ label, className, children }) {
  const box = useRef(null);
  const [isNear, setIsNear] = useState(false);

  useEffect(() => {
    if (isNear) return undefined;
    const observer = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && setIsNear(true),
      { rootMargin: '200px' }
    );
    observer.observe(box.current);
    return () => observer.disconnect();
  }, [isNear]);

  return (
    <div ref={box} className={className}>
      {isNear ? children : <span className="sr-only">{label}</span>}
    </div>
  );
}
