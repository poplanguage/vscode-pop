import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, it } from 'node:test';

import { resolveLanguageServer, resolvePopCli } from '../../toolDiscovery';

const temporaryDirectories: string[] = [];

function temporaryDirectory(): string {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vscode-pop-'));
  temporaryDirectories.push(directory);
  return directory;
}

function executable(file: string): string {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  return file;
}

afterEach(() => {
  while (temporaryDirectories.length > 0) {
    fs.rmSync(temporaryDirectories.pop()!, { recursive: true, force: true });
  }
});

describe('language-server discovery', () => {
  it('prefers an explicit executable', () => {
    const root = temporaryDirectory();
    const explicit = executable(path.join(root, 'custom-server'));
    const pathServer = executable(path.join(root, 'bin', 'pop-language-server'));
    assert.equal(
      resolveLanguageServer({
        explicitServer: explicit,
        cliPath: 'pop',
        pathValue: path.dirname(pathServer),
        workspaceRoots: [],
      }),
      explicit,
    );
  });

  it('finds a sibling of an explicitly configured CLI', () => {
    const root = temporaryDirectory();
    const cli = executable(path.join(root, 'bin', 'pop'));
    const server = executable(path.join(root, 'bin', 'pop-language-server'));
    assert.equal(
      resolveLanguageServer({
        explicitServer: '',
        cliPath: cli,
        pathValue: '',
        workspaceRoots: [],
      }),
      server,
    );
  });

  it('searches PATH before workspace build outputs', () => {
    const root = temporaryDirectory();
    const pathServer = executable(path.join(root, 'bin', 'pop-language-server'));
    executable(path.join(root, 'workspace', 'target', 'debug', 'pop-language-server'));
    assert.equal(
      resolveLanguageServer({
        explicitServer: '',
        cliPath: 'pop',
        pathValue: path.dirname(pathServer),
        workspaceRoots: [path.join(root, 'workspace')],
      }),
      pathServer,
    );
  });

  it('returns undefined rather than invoking a shell fallback', () => {
    assert.equal(
      resolveLanguageServer({
        explicitServer: '',
        cliPath: 'pop',
        pathValue: '',
        workspaceRoots: [],
      }),
      undefined,
    );
  });

  it('finds popup shims even when the editor PATH is stale', () => {
    const root = temporaryDirectory();
    const popupHome = path.join(root, '.popup');
    const cli = executable(path.join(popupHome, 'bin', 'pop'));
    const server = executable(path.join(popupHome, 'bin', 'pop-language-server'));
    const options = {
      explicitServer: '',
      cliPath: 'pop',
      pathValue: '',
      popupHome,
      workspaceRoots: [],
    };

    assert.equal(resolvePopCli(options), cli);
    assert.equal(resolveLanguageServer(options), server);
  });
});
