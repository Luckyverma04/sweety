import { findStep, getStep, makeCode } from '../src/utils/totp.js';

// The person at the keyboard of `npm run owner`. answers are given in the order of the questions.
// APP_CODE stands for the code that the phone app would show for the setup key on the screen.
export const APP_CODE = 'the code from the app';

function fromBase32(text) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...text].map((char) => alphabet.indexOf(char).toString(2).padStart(5, '0')).join('');
  return Buffer.from(bits.match(/.{8}/g).map((byte) => parseInt(byte, 2)));
}

export function readScreen(screen) {
  const [, setupKey] = /((?:[A-Z2-7]{4} ){7}[A-Z2-7]{4})/.exec(screen) ?? [];
  const recoveryCodes = [...screen.matchAll(/^ {4}((?:[A-Z2-7]{4} ){3}[A-Z2-7]{4})$/gm)];
  return {
    key: setupKey && fromBase32(setupKey.replaceAll(' ', '')),
    setupKey,
    recoveryCodes: recoveryCodes.map((match) => match[1]),
  };
}

export function fakeKeyboard(answers) {
  const io = { screen: '', questions: [] };
  const answer = (question) => {
    io.questions.push(question);
    io.screen += `${question}\n`;
    if (answers.length === 0) throw new Error(`No answer for: ${question}`);
    const next = answers.shift();
    if (next !== APP_CODE) return next;
    const { key } = readScreen(io.screen);
    const code = makeCode(key, getStep());
    if (findStep(key, code) === undefined) throw new Error('The test made a wrong code.');
    return code;
  };
  io.ask = async (question) => answer(question);
  io.askHidden = async (question) => answer(question);
  io.say = (line) => {
    io.screen += `${line}\n`;
  };
  return io;
}
