import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import TerminalPanel from './components/TerminalPanel';
import { displayThemes, type DisplayThemeId } from './theme';
import { appSettings, type TerminalPaneSetting, type TerminalProfileId } from '../../shared/settings';

const workspaceItems = ['DOC', 'GEMINI.md', 'project_state.json', 'package.json'];
const defaultTerminalFontSize = appSettings.terminal.fontSize;

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);
const terminalPresets: TerminalPaneSetting[] = [
  { title: 'SHELL', profile: 'shell' },
  { title: 'MANAGER', profile: 'manager' },
  { title: 'CLAUDE', profile: 'claude', command: 'claude' },
  { title: 'CODEX', profile: 'codex', command: 'codex' },
  { title: 'GEMINI', profile: 'gemini', command: 'gemini' },
];

type TerminalPane = TerminalPaneSetting & {
  id: string;
};

function createPaneId(): string {
  return crypto.randomUUID ? crypto.randomUUID() : `term-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createTerminalPane(setting: TerminalPaneSetting): TerminalPane {
  return {
    id: createPaneId(),
    title: setting.title,
    profile: setting.profile,
    ...(setting.command ? { command: setting.command } : {}),
  };
}

function getTerminalGridClass(paneCount: number): string {
  if (paneCount === 1) {
    return 'terminal-grid terminal-grid-single';
  }

  if (paneCount === 2) {
    return 'terminal-grid terminal-grid-split';
  }

  return 'terminal-grid terminal-grid-auto';
}

export default function App(): React.JSX.Element {
  const shellRef = useRef<HTMLElement | null>(null);
  const workbenchRef = useRef<HTMLElement | null>(null);
  const defaultTerminalFontSizeRef = useRef(defaultTerminalFontSize);
  const [sidebarWidth, setSidebarWidth] = useState(260);
  const [terminalSplit, setTerminalSplit] = useState(50);
  const [displayTheme, setDisplayTheme] = useState<DisplayThemeId>(appSettings.appearance.theme);
  const [crtEnabled, setCrtEnabled] = useState(appSettings.appearance.crtEnabled);
  const [appZoomFactor, setAppZoomFactor] = useState(appSettings.zoom.appZoomFactor);
  const [terminalFontSize, setTerminalFontSize] = useState(defaultTerminalFontSize);
  const [selectedPresetProfile, setSelectedPresetProfile] = useState<TerminalProfileId>('shell');
  const [workspacePath, setWorkspacePath] = useState('');
  const [configPath, setConfigPath] = useState('');
  const [logsPath, setLogsPath] = useState('');
  const [terminalPanes, setTerminalPanes] = useState<TerminalPane[]>(() =>
    appSettings.terminals.defaultPanes.map(createTerminalPane),
  );

  const beginSidebarResize = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);

    const handlePointerMove = (moveEvent: PointerEvent): void => {
      const shellBounds = shellRef.current?.getBoundingClientRect();
      if (!shellBounds) {
        return;
      }

      const availableWidth = shellBounds.width;
      const nextWidth = moveEvent.clientX - shellBounds.left;
      setSidebarWidth(clamp(nextWidth, 180, Math.max(180, availableWidth - 560)));
    };

    const stopResize = (): void => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopResize);
      window.removeEventListener('pointercancel', stopResize);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', stopResize);
    window.addEventListener('pointercancel', stopResize);
  }, []);

  const beginTerminalResize = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);

    const handlePointerMove = (moveEvent: PointerEvent): void => {
      const workbenchBounds = workbenchRef.current?.getBoundingClientRect();
      if (!workbenchBounds) {
        return;
      }

      const relativeX = moveEvent.clientX - workbenchBounds.left - 10;
      const usableWidth = workbenchBounds.width - 20;
      setTerminalSplit(clamp((relativeX / usableWidth) * 100, 25, 75));
    };

    const stopResize = (): void => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopResize);
      window.removeEventListener('pointercancel', stopResize);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', stopResize);
    window.addEventListener('pointercancel', stopResize);
  }, []);

  useEffect(() => {
    window.settingsApi.get().then((settings) => {
      setDisplayTheme(settings.appearance.theme);
      setCrtEnabled(settings.appearance.crtEnabled);
      setAppZoomFactor(settings.zoom.appZoomFactor);
      setTerminalFontSize(settings.terminal.fontSize);
    });
    window.settingsApi.getPath().then(({ path }) => setConfigPath(path));
    window.logsApi.getPath().then(({ path }) => setLogsPath(path));
    window.workspaceApi.getCurrent().then(({ path }) => setWorkspacePath(path));

    const unsubscribeZoom = window.appControls.onAppZoomChanged((zoomFactor) => {
      setAppZoomFactor(zoomFactor);
    });
    const applyTerminalFontCommand = (command: 'increase' | 'decrease' | 'reset'): void => {
      setTerminalFontSize((fontSize) => {
        if (command === 'reset') {
          const resetFontSize = defaultTerminalFontSizeRef.current;
          void window.settingsApi.update({ terminal: { fontSize: resetFontSize } });
          return resetFontSize;
        }

        const delta = command === 'increase' ? 1 : -1;
        const nextFontSize = clamp(fontSize + delta, appSettings.terminal.minFontSize, appSettings.terminal.maxFontSize);
        void window.settingsApi.update({ terminal: { fontSize: nextFontSize } });
        return nextFontSize;
      });
    };
    const unsubscribeFont = window.appControls.onTerminalFontCommand(applyTerminalFontCommand);
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (!event.ctrlKey || !event.shiftKey) {
        return;
      }

      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        applyTerminalFontCommand('increase');
        return;
      }

      if (event.key === '-' || event.code === 'Minus') {
        event.preventDefault();
        applyTerminalFontCommand('decrease');
        return;
      }

      if (event.key === '0' || event.code === 'Digit0') {
        event.preventDefault();
        applyTerminalFontCommand('reset');
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });

    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      unsubscribeZoom();
      unsubscribeFont();
    };
  }, []);

  const addTerminalPane = useCallback(() => {
    const preset = terminalPresets.find((item) => item.profile === selectedPresetProfile) ?? terminalPresets[0];
    setTerminalPanes((panes) => [...panes, createTerminalPane(preset)]);
  }, [selectedPresetProfile]);

  const closeTerminalPane = useCallback((id: string) => {
    setTerminalPanes((panes) => {
      if (panes.length <= 1) {
        return panes;
      }

      return panes.filter((pane) => pane.id !== id);
    });
  }, []);

  const selectWorkspace = useCallback(() => {
    window.workspaceApi.select().then((result) => {
      if (result) {
        setWorkspacePath(result.path);
      }
    });
  }, []);

  const selectDisplayTheme = useCallback((theme: DisplayThemeId) => {
    setDisplayTheme(theme);
    void window.settingsApi.update({ appearance: { theme } });
  }, []);

  const toggleCrt = useCallback(() => {
    setCrtEnabled((enabled) => {
      const nextEnabled = !enabled;
      void window.settingsApi.update({ appearance: { crtEnabled: nextEnabled } });
      return nextEnabled;
    });
  }, []);

  const openConfigFile = useCallback(() => {
    window.settingsApi.openFile().then(({ path }) => setConfigPath(path));
  }, []);

  const openConfigFolder = useCallback(() => {
    window.settingsApi.openFolder().then(({ path }) => setConfigPath(path));
  }, []);

  const openLogsFolder = useCallback(() => {
    window.logsApi.openFolder().then(({ path }) => setLogsPath(path));
  }, []);

  const canCloseTerminal = terminalPanes.length > 1;
  const isSplitLayout = terminalPanes.length === 2;

  return (
    <main
      ref={shellRef}
      className={`app-shell theme-${displayTheme}${crtEnabled ? ' crt-enabled' : ''}`}
      style={
        {
          gridTemplateColumns: `${sidebarWidth}px 6px minmax(0, 1fr)`,
          '--terminal-font-size': `${terminalFontSize}px`,
        } as React.CSSProperties
      }
    >
      <aside className="sidebar">
        <header className="sidebar-header">
          <span className="project-kicker">C:\WORKSPACE</span>
          <h1>MULTYTERM</h1>
          <div className="workspace-panel">
            <span className="workspace-label">NEW TERMINAL CWD</span>
            <span className="workspace-path" title={workspacePath}>
              {workspacePath || 'Loading...'}
            </span>
            <span className="workspace-note">Applies to new terminals</span>
            <button type="button" className="control-button workspace-open-button" onClick={selectWorkspace}>
              SET CWD
            </button>
          </div>
          <div className="workspace-panel config-panel">
            <span className="workspace-label">LOGS</span>
            <span className="workspace-path" title={logsPath}>
              {logsPath || 'Loading...'}
            </span>
            <div className="config-actions">
              <button type="button" className="control-button workspace-open-button" onClick={openLogsFolder}>
                FOLDER
              </button>
            </div>
          </div>
          <div className="workspace-panel config-panel">
            <span className="workspace-label">USER CONFIG</span>
            <span className="workspace-path" title={configPath}>
              {configPath || 'Loading...'}
            </span>
            <div className="config-actions">
              <button type="button" className="control-button workspace-open-button" onClick={openConfigFile}>
                FILE
              </button>
              <button type="button" className="control-button workspace-open-button" onClick={openConfigFolder}>
                FOLDER
              </button>
            </div>
          </div>
        </header>
        <nav className="file-tree" aria-label="Workspace files">
          {workspaceItems.map((item) => (
            <button key={item} type="button" className="file-item">
              {item}
            </button>
          ))}
        </nav>
      </aside>
      <div
        className="resize-handle resize-handle-shell"
        role="separator"
        aria-label="Resize sidebar"
        aria-orientation="vertical"
        tabIndex={0}
        onPointerDown={beginSidebarResize}
      />

      <section ref={workbenchRef} className="terminal-workbench" aria-label="Terminal grid">
        <header className="workbench-header">
          <div>
            <span className="project-kicker">PHASE 1 / TERMINAL BUS</span>
            <h2>AI COWORK TERMINALS</h2>
          </div>
          <div className="display-controls" aria-label="Display controls">
            <div className="theme-switcher" aria-label="Theme selection">
              {displayThemes.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  className="control-button"
                  aria-pressed={displayTheme === theme.id}
                  onClick={() => selectDisplayTheme(theme.id)}
                >
                  {theme.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="control-button crt-toggle"
              aria-pressed={crtEnabled}
              onClick={toggleCrt}
            >
              CRT
            </button>
            <select
              className="preset-select"
              aria-label="Terminal preset"
              value={selectedPresetProfile}
              onChange={(event) => setSelectedPresetProfile(event.target.value as TerminalProfileId)}
            >
              {terminalPresets.map((preset) => (
                <option key={preset.profile} value={preset.profile}>
                  {preset.title}
                </option>
              ))}
            </select>
            <button type="button" className="control-button" onClick={addTerminalPane}>
              + TERM
            </button>
            <span className="status-pill">UI: {Math.round(appZoomFactor * 100)}%</span>
            <span className="status-pill">FONT: {terminalFontSize}px</span>
            <span className="status-pill">PTY: ONLINE</span>
          </div>
        </header>

        <div
          className={getTerminalGridClass(terminalPanes.length)}
          style={isSplitLayout ? { gridTemplateColumns: `${terminalSplit}fr 6px ${100 - terminalSplit}fr` } : undefined}
        >
          {terminalPanes.map((pane, index) => (
            <Fragment key={pane.id}>
              {isSplitLayout && index === 1 ? (
                <div
                  key="terminal-splitter"
                  className="resize-handle resize-handle-terminal"
                  role="separator"
                  aria-label="Resize terminals"
                  aria-orientation="vertical"
                  tabIndex={0}
                  onPointerDown={beginTerminalResize}
                />
              ) : null}
              <TerminalPanel
                title={pane.title}
                profile={pane.profile}
                autoCommand={pane.command}
                canClose={canCloseTerminal}
                displayTheme={displayTheme}
                fontSize={terminalFontSize}
                onClose={() => closeTerminalPane(pane.id)}
              />
            </Fragment>
          ))}
        </div>
      </section>
    </main>
  );
}
