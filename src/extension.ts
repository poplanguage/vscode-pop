import * as path from 'node:path';
import * as os from 'node:os';
import * as vscode from 'vscode';
import {
  LanguageClient,
  LanguageClientOptions,
  ServerOptions,
} from 'vscode-languageclient/node';

import { resolveLanguageServer, resolvePopCli } from './toolDiscovery';

let client: LanguageClient | undefined;
let output: vscode.LogOutputChannel | undefined;

function configuration(): vscode.WorkspaceConfiguration {
  return vscode.workspace.getConfiguration('pop');
}

function workspaceRoots(): string[] {
  return vscode.workspace.workspaceFolders?.map((folder) => folder.uri.fsPath) ?? [];
}

function toolDiscoveryOptions() {
  return {
    explicitServer: configuration().get<string>('server.path', ''),
    cliPath: configuration().get<string>('cli.path', 'pop'),
    pathValue: process.env.PATH,
    popupHome: process.env.POPUP_HOME || path.join(os.homedir(), '.popup'),
    workspaceRoots: workspaceRoots(),
  };
}

async function startLanguageServer(): Promise<void> {
  if (client || !configuration().get<boolean>('server.enabled', true)) {
    return;
  }
  const server = resolveLanguageServer(toolDiscoveryOptions());
  if (!server) {
    const openSettings = vscode.l10n.t('Open Settings');
    const selected = await vscode.window.showWarningMessage(
      vscode.l10n.t(
        'Pop Lang language server was not found. Build it or configure pop.server.path.',
      ),
      openSettings,
    );
    if (selected === openSettings) {
      await vscode.commands.executeCommand('workbench.action.openSettings', 'pop.server.path');
    }
    return;
  }

  output ??= vscode.window.createOutputChannel('Pop Lang', { log: true });
  const environment = { ...process.env };
  const language = configuration().get<string>('server.language', 'auto');
  if (language && language !== 'auto') {
    environment.POP_LANGUAGE = language;
  }
  const serverOptions: ServerOptions = {
    command: server,
    args: configuration().get<string[]>('server.arguments', []),
    options: { env: environment },
  };
  const clientOptions: LanguageClientOptions = {
    documentSelector: [
      { language: 'pop', scheme: 'file' },
      { language: 'pop', scheme: 'untitled' },
    ],
    outputChannel: output,
    traceOutputChannel: output,
  };
  const next = new LanguageClient(
    'popLanguageServer',
    'Pop Lang Language Server',
    serverOptions,
    clientOptions,
  );
  client = next;
  try {
    await next.start();
  } catch (error) {
    client = undefined;
    output.appendLine(String(error));
    void vscode.window.showErrorMessage(
      vscode.l10n.t('Pop Lang language server failed to start. See the Pop Lang output channel.'),
    );
  }
}

async function stopLanguageServer(): Promise<void> {
  const running = client;
  client = undefined;
  if (running) {
    await running.stop();
  }
}

async function restartLanguageServer(): Promise<void> {
  await stopLanguageServer();
  await startLanguageServer();
}

function activePopDocument(): vscode.TextDocument | undefined {
  const document = vscode.window.activeTextEditor?.document;
  if (!document || document.languageId !== 'pop') {
    void vscode.window.showWarningMessage(vscode.l10n.t('Open a Pop Lang file first.'));
    return undefined;
  }
  if (document.isUntitled) {
    void vscode.window.showWarningMessage(
      vscode.l10n.t('Save the Pop Lang file before running this command.'),
    );
    return undefined;
  }
  return document;
}

async function executeCli(command: 'check' | 'run'): Promise<void> {
  const document = activePopDocument();
  if (!document) {
    return;
  }
  await document.save();
  const configuredCli = configuration().get<string>('cli.path', 'pop');
  const cli = resolvePopCli(toolDiscoveryOptions()) ?? configuredCli;
  const definition: vscode.TaskDefinition = {
    type: 'pop',
    command,
    file: document.uri.fsPath,
  };
  const folder = vscode.workspace.getWorkspaceFolder(document.uri);
  const scope = folder ?? vscode.TaskScope.Workspace;
  const task = new vscode.Task(
    definition,
    scope,
    command === 'check' ? vscode.l10n.t('Check current file') : vscode.l10n.t('Run current file'),
    'pop',
    new vscode.ProcessExecution(cli, [command, document.uri.fsPath], {
      cwd: folder?.uri.fsPath ?? path.dirname(document.uri.fsPath),
    }),
  );
  task.presentationOptions = {
    reveal: vscode.TaskRevealKind.Always,
    panel: vscode.TaskPanelKind.Dedicated,
    clear: true,
  };
  await vscode.tasks.executeTask(task);
}

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  output = vscode.window.createOutputChannel('Pop Lang', { log: true });
  context.subscriptions.push(
    output,
    vscode.commands.registerCommand('pop.checkFile', () => executeCli('check')),
    vscode.commands.registerCommand('pop.runFile', () => executeCli('run')),
    vscode.commands.registerCommand('pop.restartServer', restartLanguageServer),
    vscode.commands.registerCommand('pop.showServerOutput', () => output?.show(true)),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (
        event.affectsConfiguration('pop.server') ||
        event.affectsConfiguration('pop.cli.path')
      ) {
        void restartLanguageServer();
      }
    }),
  );
  await startLanguageServer();
}

export async function deactivate(): Promise<void> {
  await stopLanguageServer();
}
