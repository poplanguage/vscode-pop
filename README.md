# Pop Lang for Visual Studio Code

Official Visual Studio Code integration for Pop Lang.

## Features

- Pop Lang syntax highlighting, brackets, comments, indentation, and snippets;
- localized extension UI in English, Simplified Chinese, Japanese, Brazilian
  Portuguese, and Spanish;
- compiler syntax, resolution, type, and documentation diagnostics from the
  official `pop-language-server` process;
- checked XML documentation hover and namespace declaration symbols;
- compiler-produced related diagnostics and safe quick fixes;
- parameter-name inlay hints for statically resolved direct calls;
- compiler-resolved definition navigation for namespace-scope functions and
  direct calls in the current same-Bubble snapshot;
- conservative same-Bubble analysis for dependency-free Packages;
- `Pop: Check Current File` and `Pop: Run Current File` commands using the
  installed `pop` CLI; and
- explicit, portable tool discovery with no shell-output scraping.

Completion, signature help, local/member and cross-Bubble navigation,
references, rename, formatting, semantic tokens, and complete
Workspace/dependency analysis
will be enabled only as the corresponding Pop Lang server contracts become
available. The extension does not emulate those features locally.

## Install a packaged build

```text
npm ci
npm run package
code --install-extension dist/pop-lang-0.1.0.vsix
```

The packaged VSIX is written to `dist/pop-lang-0.1.0.vsix`. CI also publishes
the VSIX as a workflow artifact.

## Configure tools

Build the language server from the Pop Lang repository:

```text
cargo build -p pop-language-server
```

The extension searches, in order:

1. `pop.server.path`;
2. a `pop-language-server` sibling of an explicitly configured `pop.cli.path`;
3. `pop-language-server` on `PATH`;
4. the active `popup` toolchain under `POPUP_HOME` or `~/.popup`;
5. `target/debug/pop-language-server` and `target/release/pop-language-server`
   below each open workspace folder.

Set `pop.server.language` to override the editor language for diagnostics. The
default `auto` uses the VS Code initialization locale and Pop Lang fallback
rules.

## Development

```text
npm ci
npm run check
npm test
npm run package
```

Press `F5` to start an Extension Development Host using `.vscode/launch.json`.
