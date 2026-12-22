// `npm install` runs this through the `prepare` script. It sets up the git hooks
// in a git clone and stays quiet otherwise (a downloaded ZIP, or a production
// install without dev dependencies).
import { existsSync } from 'fs';

if (process.env.HUSKY !== '0' && existsSync('.git')) {
  try {
    const { default: husky } = await import('husky');
    const message = husky();

    if (message) {
      console.log(message);
    }
  } catch {
    // husky is a dev dependency: not installed with `npm ci --omit=dev`
  }
}
