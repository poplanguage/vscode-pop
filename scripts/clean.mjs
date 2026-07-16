import { rmSync } from 'node:fs';

for (const directory of ['out', 'build', 'dist']) {
  rmSync(directory, { recursive: true, force: true });
}
