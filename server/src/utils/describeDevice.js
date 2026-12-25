// One word each for the browser, the system and the kind of device, and no version: enough to
// recognise a login, not enough to recognise a computer. The first rule that fits wins, because a
// browser also names the ones it is built on, and an iPhone says it is "like Mac OS X".
const BROWSERS = [
  [/Edg(e|A|iOS)?\//, 'edge'],
  [/SamsungBrowser\//, 'samsung'],
  [/OPR\//, 'other'],
  [/Firefox\/|FxiOS\//, 'firefox'],
  [/Chrome\/|CriOS\//, 'chrome'],
  [/Safari\//, 'safari'],
];
const SYSTEMS = [
  [/Windows/, 'windows'],
  [/Android/, 'android'],
  [/iPhone|iPad|iPod/, 'ios'],
  [/Mac OS X|Macintosh/, 'macos'],
  [/CrOS/, 'other'],
  [/Linux/, 'linux'],
];
// An iPad often says that it is a Mac, and then counts as a computer.
const DEVICES = [
  [/iPad|Android(?!.*Mobi)/, 'tablet'],
  [/Mobi|iPhone|iPod/, 'phone'],
];

const firstWord = (rules, text, otherwise) =>
  rules.find(([pattern]) => pattern.test(text))?.[1] ?? otherwise;

export function describeDevice(userAgent = '') {
  return {
    browser: firstWord(BROWSERS, userAgent, 'other'),
    system: firstWord(SYSTEMS, userAgent, 'other'),
    device: firstWord(DEVICES, userAgent, 'computer'),
  };
}
