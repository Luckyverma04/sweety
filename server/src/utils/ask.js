import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';

// Questions on a real keyboard. What is typed is shown only while `ask` waits, so a password never
// reaches the screen, and there is no history that could bring it back.
export function openPrompt(input = process.stdin, output = process.stdout) {
  let isShown = false;
  const echo = new Writable({
    write(chunk, encoding, done) {
      if (isShown) output.write(chunk);
      done();
    },
  });
  const readline = createInterface({ input, output: echo, terminal: true, historySize: 0 });
  // Ctrl+C. Nothing is saved before the last question, so stopping at once is safe.
  readline.on('SIGINT', () => {
    output.write('\nStopped. Nothing was saved.\n');
    process.exit(130);
  });

  return {
    say(line) {
      output.write(`${line}\n`);
    },
    async ask(question) {
      isShown = true;
      try {
        return await readline.question(question);
      } finally {
        isShown = false;
      }
    },
    async askHidden(question) {
      output.write(question);
      const answer = await readline.question('');
      output.write('\n');
      return answer;
    },
    close() {
      readline.close();
    },
  };
}
