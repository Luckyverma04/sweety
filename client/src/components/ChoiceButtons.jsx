import { buttonClass } from './buttonClass.js';

// Yes and No look the same and are the same size: neither is the one to press.
export default function ChoiceButtons({ chosen, onChoose }) {
  const button = (value, label) => (
    <button
      className={buttonClass('outline', 'w-28 aria-pressed:border-accent aria-pressed:bg-accent-soft')}
      type="button"
      aria-pressed={chosen === undefined ? undefined : chosen === value}
      onClick={() => onChoose(value)}
    >
      {label}
    </button>
  );
  return (
    <div className="flex flex-wrap gap-3">
      {button(true, 'Yes')}
      {button(false, 'No')}
    </div>
  );
}
