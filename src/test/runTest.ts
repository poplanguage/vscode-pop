import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { runTests } from '@vscode/test-electron';

async function main(): Promise<void> {
  const extensionDevelopmentPath = path.resolve(__dirname, '..', '..');
  const extensionTestsPath = path.resolve(__dirname, 'suite', 'index');
  process.env.POP_TEST_SERVER ??= path.resolve(
    extensionDevelopmentPath,
    '..',
    'pop',
    'target',
    'debug',
    process.platform === 'win32' ? 'pop-language-server.exe' : 'pop-language-server',
  );
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vscode-pop-test-'));
  try {
    await runTests({
      extensionDevelopmentPath,
      extensionTestsPath,
      launchArgs: [
        '--disable-extensions',
        '--user-data-dir',
        path.join(root, 'user-data'),
        '--extensions-dir',
        path.join(root, 'extensions'),
      ],
    });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
