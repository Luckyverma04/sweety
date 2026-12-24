import { Coffee, Moon, Sun, Sunrise } from 'lucide-react';

// The same names as in the server's slots.js, in the order of the day.
export const SLOT_LABELS = {
  morning_fasting: 'Morning (fasting)',
  after_breakfast: 'After breakfast',
  after_lunch: 'After lunch',
  after_dinner: 'After dinner',
};

export const SLOT_ICONS = {
  morning_fasting: Sunrise,
  after_breakfast: Coffee,
  after_lunch: Sun,
  after_dinner: Moon,
};

export const SLOTS = Object.keys(SLOT_LABELS);
