import * as vscode from 'vscode';
import { registerCommands } from './commands';
import { homeDir, profilesRoot, clauduoRoot } from './core/paths';
import { syncAllLinks } from './core/profiles';
import { ClauduoState } from './state';
import { runDoctor } from './ui/doctor';
import { StatusBar } from './ui/statusBar';
import { AccountDecorations, attentionBadge, ProfilesTree, viewMessage } from './ui/treeView';
import { WelcomePage } from './ui/welcome';

export function activate(ctx: vscode.ExtensionContext): void {
  // 1. FIRST, synchronously, before Claude Code starts in this window: pick and apply the account.
  const state = new ClauduoState(ctx);
  try {
    state.resolveAndApply();
  } catch (e) {
    // Never block VS Code; Claude Code then simply uses its normal default.
    console.error('[Clauduo] could not apply account', e);
  }

  // 2. Everything else is UI and can take its time.
  const out = vscode.window.createOutputChannel('Clauduo');
  const status = new StatusBar(state);
  const tree = new ProfilesTree(state);
  const view = vscode.window.createTreeView('clauduo.profiles', { treeDataProvider: tree, showCollapseAll: false });
  const decorations = new AccountDecorations(state);
  ctx.subscriptions.push(state, out, status, view, vscode.window.registerFileDecorationProvider(decorations));

  const render = () => {
    status.render();
    tree.refresh();
    decorations.refresh();
    view.description = state.active?.name ?? 'external';
    view.badge = attentionBadge(state);
    view.message = viewMessage(state);
  };
  render();
  ctx.subscriptions.push(state.onDidChange(render));

  registerCommands(ctx, state, out);

  // Welcome page on first install, "what's new" after a minor/major update.
  const welcome = new WelcomePage(ctx, state);
  ctx.subscriptions.push(
    welcome,
    vscode.commands.registerCommand('clauduo.showWelcome', () => welcome.show({ kind: 'welcome' })),
    vscode.commands.registerCommand('clauduo.showWhatsNew', () => welcome.show({ kind: 'update' })),
  );
  setTimeout(() => {
    try {
      welcome.showOnStartup();
    } catch (e) {
      out.appendLine(`Could not show the welcome page: ${e}`);
    }
  }, 1500);

  // Keep every window in sync: registry edits from other windows, and sign-ins finishing.
  const watch = (base: string, glob: string) => {
    const w = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(vscode.Uri.file(base), glob));
    const onAny = () => state.reload();
    ctx.subscriptions.push(w, w.onDidCreate(onAny), w.onDidChange(onAny), w.onDidDelete(onAny));
  };
  try {
    watch(clauduoRoot(), 'profiles.json');
    watch(profilesRoot(), '*/.claude.json');
    watch(homeDir(), '.claude.json');
  } catch {
    // watchers are a nicety; focus changes refresh too
  }
  ctx.subscriptions.push(vscode.window.onDidChangeWindowState((s) => s.focused && state.reload()));
  ctx.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => e.affectsConfiguration('clauduo') && render()),
  );

  // If another window deleted the account this window uses, say so once.
  let warnedMissing = false;
  ctx.subscriptions.push(
    state.onDidChange(() => {
      if (warnedMissing || state.resolution.kind !== 'profile' || state.find(state.resolution.id)) return;
      warnedMissing = true;
      void vscode.window
        .showWarningMessage('The Claude account used by this window was deleted.', 'Switch Account')
        .then((c) => c && vscode.commands.executeCommand('clauduo.switch'));
    }),
  );

  // Quiet background upkeep: link newly appeared shared items, then health-check.
  setTimeout(() => {
    try {
      syncAllLinks();
    } catch {
      /* reported by Doctor */
    }
    if (state.claudeStartedFirst && state.active?.configDir) {
      void vscode.window
        .showWarningMessage(
          `Claude Code started before Clauduo, so it may not be using "${state.active.name}" yet.`,
          'Reload Window',
        )
        .then((c) => c && vscode.commands.executeCommand('workbench.action.reloadWindow'));
    }
    void runDoctor(state, out, { quietIfHealthy: true });
  }, 4000);
}

export function deactivate(): void {
  // Nothing to undo: process.env dies with this extension host, and VS Code
  // removes our terminal environment collection when the extension is uninstalled.
}
