import * as fs from 'node:fs';
import * as path from 'node:path';

export interface ToolDiscoveryOptions {
  explicitServer: string;
  cliPath: string;
  pathValue: string | undefined;
  popupHome?: string;
  workspaceRoots: readonly string[];
  platform?: NodeJS.Platform;
}

function popupTool(
  name: string,
  options: ToolDiscoveryOptions,
  platform: NodeJS.Platform,
): string | undefined {
  if (!options.popupHome) {
    return undefined;
  }
  for (const executable of executableNames(name, platform)) {
    const candidate = path.join(options.popupHome, 'bin', executable);
    if (isExecutable(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

export function resolvePopCli(options: ToolDiscoveryOptions): string | undefined {
  const platform = options.platform ?? process.platform;
  const configured = resolveConfiguredTool(options.cliPath, options.pathValue, platform);
  if (configured) {
    return configured;
  }
  if (options.cliPath && options.cliPath !== 'pop') {
    return undefined;
  }
  return popupTool('pop', options, platform);
}

function executableNames(name: string, platform: NodeJS.Platform): readonly string[] {
  return platform === 'win32' ? [`${name}.exe`, `${name}.cmd`, `${name}.bat`, name] : [name];
}

function isExecutable(candidate: string): boolean {
  try {
    fs.accessSync(candidate, fs.constants.X_OK);
    return fs.statSync(candidate).isFile();
  } catch {
    return false;
  }
}

function findOnPath(
  name: string,
  pathValue: string | undefined,
  platform: NodeJS.Platform,
): string | undefined {
  for (const directory of pathValue?.split(path.delimiter).filter(Boolean) ?? []) {
    for (const executable of executableNames(name, platform)) {
      const candidate = path.join(directory, executable);
      if (isExecutable(candidate)) {
        return candidate;
      }
    }
  }
  return undefined;
}

function resolveConfiguredTool(
  value: string,
  pathValue: string | undefined,
  platform: NodeJS.Platform,
): string | undefined {
  if (!value) {
    return undefined;
  }
  if (path.isAbsolute(value) || value.includes('/') || value.includes('\\')) {
    const candidate = path.resolve(value);
    return isExecutable(candidate) ? candidate : undefined;
  }
  return findOnPath(value, pathValue, platform);
}

export function resolveLanguageServer(options: ToolDiscoveryOptions): string | undefined {
  const platform = options.platform ?? process.platform;
  const configured = resolveConfiguredTool(options.explicitServer, options.pathValue, platform);
  if (configured) {
    return configured;
  }

  const resolvedCli = resolvePopCli(options);
  if (resolvedCli) {
    const cli = path.resolve(resolvedCli);
    for (const name of executableNames('pop-language-server', platform)) {
      const sibling = path.join(path.dirname(cli), name);
      if (isExecutable(sibling)) {
        return sibling;
      }
    }
  }

  const installed = findOnPath('pop-language-server', options.pathValue, platform);
  if (installed) {
    return installed;
  }


  const popupServer = popupTool('pop-language-server', options, platform);
  if (popupServer) {
    return popupServer;
  }

  for (const root of options.workspaceRoots) {
    for (const profile of ['debug', 'release']) {
      for (const name of executableNames('pop-language-server', platform)) {
        const candidate = path.join(root, 'target', profile, name);
        if (isExecutable(candidate)) {
          return candidate;
        }
      }
    }
  }
  return undefined;
}
