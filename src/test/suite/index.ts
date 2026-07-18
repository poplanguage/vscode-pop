import assert from 'node:assert/strict';
import * as vscode from 'vscode';

async function waitForDiagnostics(uri: vscode.Uri): Promise<readonly vscode.Diagnostic[]> {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const diagnostics = vscode.languages.getDiagnostics(uri);
    if (diagnostics.length > 0) {
      return diagnostics;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return [];
}

export async function run(): Promise<void> {
  const server = process.env.POP_TEST_SERVER;
  assert.ok(server, 'POP_TEST_SERVER must identify the built server');
  await vscode.workspace
    .getConfiguration('pop')
    .update('server.path', server, vscode.ConfigurationTarget.Global);
  await vscode.workspace
    .getConfiguration('pop')
    .update('server.language', 'en', vscode.ConfigurationTarget.Global);

  const extension = vscode.extensions.getExtension('poplanguage.pop-lang');
  assert.ok(extension, 'development extension is installed');
  await extension.activate();

  const document = await vscode.workspace.openTextDocument({
    language: 'pop',
    content:
      'namespace Example\n' +
      '--- <summary>\n' +
      '--- Returns a configured value.\n' +
      '--- </summary>\n' +
      'public function value(): Int\n' +
      '    return missing\n' +
      'end\n',
  });
  await vscode.window.showTextDocument(document);
  assert.equal(document.languageId, 'pop');

  const diagnostics = await waitForDiagnostics(document.uri);
  assert.ok(diagnostics.length > 0, 'language server publishes compiler diagnostics');
  assert.ok(
    diagnostics.every((diagnostic) => String(diagnostic.code).startsWith('POP')),
    'diagnostic codes remain stable Pop Lang identities',
  );
  assert.ok(
    diagnostics.some((diagnostic) => String(diagnostic.code) === 'POP1002'),
    'syntactically valid semantic errors come from the compiler front end',
  );

  const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
    'vscode.executeHoverProvider',
    document.uri,
    new vscode.Position(4, 17),
  );
  assert.ok(hovers?.length, 'hover provider returns compiler documentation');
  const hoverText = hovers
    .flatMap((hover) =>
      hover.contents.map((content) => (typeof content === 'string' ? content : content.value)),
    )
    .join('\n')
    .replaceAll('&nbsp;', ' ');
  assert.ok(
    hoverText.includes('Returns a configured value.'),
    `hover contains checked XML documentation: ${JSON.stringify(hoverText)}`,
  );

  const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
    'vscode.executeDocumentSymbolProvider',
    document.uri,
  );
  assert.ok(symbols?.some((symbol) => symbol.name === 'value'), 'document symbols are available');

  const hintDocument = await vscode.workspace.openTextDocument({
    language: 'pop',
    content:
      'namespace Example\n' +
      'function add(left: Int, right: Int): Int\n' +
      '    return left + right\n' +
      'end\n' +
      'function answer(): Int\n' +
      '    return add(20, 22)\n' +
      'end\n',
  });
  const hints = await vscode.commands.executeCommand<vscode.InlayHint[]>(
    'vscode.executeInlayHintProvider',
    hintDocument.uri,
    new vscode.Range(0, 0, hintDocument.lineCount, 0),
  );
  const hintLabels = hints?.map((hint) =>
    typeof hint.label === 'string' ? hint.label : hint.label.map((part) => part.value).join(''),
  );
  assert.ok(hintLabels?.includes('left:'), 'compiler parameter hint is available for left');
  assert.ok(hintLabels?.includes('right:'), 'compiler parameter hint is available for right');

  const definitions = await vscode.commands.executeCommand<vscode.Location[]>(
    'vscode.executeDefinitionProvider',
    hintDocument.uri,
    new vscode.Position(5, 12),
  );
  assert.equal(definitions?.length, 1, 'compiler definition navigation returns one target');
  assert.equal(definitions[0].uri.toString(), hintDocument.uri.toString());
  assert.deepEqual(definitions[0].range.start, new vscode.Position(1, 9));
  assert.deepEqual(definitions[0].range.end, new vscode.Position(1, 12));

  const fixDocument = await vscode.workspace.openTextDocument({
    language: 'pop',
    content: 'namespace Example\nexport function value(): Int\n    return 42\nend\n',
  });
  const fixDiagnostics = await waitForDiagnostics(fixDocument.uri);
  const exportDiagnostic = fixDiagnostics.find(
    (diagnostic) => String(diagnostic.code) === 'POP0004',
  );
  assert.ok(exportDiagnostic, 'compiler export diagnostic is available');
  const actions = await vscode.commands.executeCommand<(vscode.CodeAction | vscode.Command)[]>(
    'vscode.executeCodeActionProvider',
    fixDocument.uri,
    exportDiagnostic.range,
  );
  const quickFix = actions?.find(
    (action): action is vscode.CodeAction =>
      'kind' in action && action.kind?.contains(vscode.CodeActionKind.QuickFix) === true,
  );
  assert.ok(quickFix?.edit, 'compiler quick fix is exposed as a versioned WorkspaceEdit');
  assert.equal(quickFix.isPreferred, true, 'safe compiler fix is preferred');
  assert.equal(await vscode.workspace.applyEdit(quickFix.edit), true, 'quick fix applies');
  assert.ok(fixDocument.getText().includes('public function value'));

  const commands = await vscode.commands.getCommands(true);
  for (const command of [
    'pop.checkFile',
    'pop.runFile',
    'pop.restartServer',
    'pop.showServerOutput',
  ]) {
    assert.ok(commands.includes(command), `${command} is registered`);
  }
}
