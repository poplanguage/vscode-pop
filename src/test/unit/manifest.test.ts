import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, it } from 'node:test';

const root = path.resolve(__dirname, '..', '..', '..');

function json(file: string): Record<string, unknown> {
  return JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')) as Record<string, unknown>;
}

function keys(file: string): string[] {
  return Object.keys(json(file)).sort();
}

describe('extension manifest', () => {
  it('contributes syntax scopes without overriding the user theme', () => {
    const manifest = json('package.json');
    const contributes = manifest.contributes as Record<string, unknown>;
    assert.equal(contributes.themes, undefined);
    assert.equal(contributes.semanticTokenScopes, undefined);
    assert.equal(contributes.semanticTokenColors, undefined);
    assert.ok(Array.isArray(contributes.grammars));
    assert.ok(Array.isArray(contributes.languages));

    const settings = json('.vscode/settings.json');
    assert.equal(settings['workbench.colorCustomizations'], undefined);
    assert.equal(settings['editor.tokenColorCustomizations'], undefined);
    assert.equal(settings['editor.semanticTokenColorCustomizations'], undefined);
  });

  it('keeps package and runtime localization keys complete in all languages', () => {
    const packageKeys = keys('package.nls.json');
    const runtimeKeys = keys('l10n/bundle.l10n.json');
    for (const suffix of ['zh-cn', 'ja', 'pt-br', 'es']) {
      assert.deepEqual(keys(`package.nls.${suffix}.json`), packageKeys);
      assert.deepEqual(keys(`l10n/bundle.l10n.${suffix}.json`), runtimeKeys);
    }
  });
});
