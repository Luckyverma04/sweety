import { check } from './httpError.js';

export const TOPICS = ['problem', 'idea', 'other'];
export const MESSAGE_LENGTH = 1000;

// Returns what may be stored. Every number, in any script, becomes "#": a number could be a
// glucose value or a date.
export function validateFeedback(body) {
  const { topic, message } = body ?? {};
  check(TOPICS.includes(topic), 'topic', 'Please choose a topic.');
  const text = typeof message === 'string' ? message.replaceAll('\0', '').trim() : '';
  check(text, 'message', 'Please write a message.');
  check(text.length <= MESSAGE_LENGTH, 'message', 'Message must be 1,000 characters or fewer.');
  return { topic, message: text.replace(/\p{N}+/gu, '#') };
}
