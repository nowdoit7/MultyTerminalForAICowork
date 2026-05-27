import { useCallback, useRef, useState } from 'react';
import TerminalPanel from './components/TerminalPanel';

const workspaceItems = ['DOC', 'GEMINI.md', 'project_state.json', 'package.json'];
const terminalSlots = ['Manager', 'Worker A'];

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);

export default function App(): React.JSX.Element {
  const shellRef = useRef<HTMLElement | null>(null);
  const workbenchRef = useRef<HTMLElement | null>(null);
  const [sidebarWidth, setSidebarWidth] = useState(260);
  const [terminalSplit, setTerminalSplit] = useState(50);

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

  return (
    <main
      ref={shellRef}
      className="app-shell"
      style={{ gridTemplateColumns: `${sidebarWidth}px 6px minmax(0, 1fr)` }}
    >
      <aside className="sidebar">
        <header className="sidebar-header">
          <span className="project-kicker">Workspace</span>
          <h1>MultyTerminal</h1>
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
            <span className="project-kicker">Phase 1</span>
            <h2>AI Cowork Terminals</h2>
          </div>
          <span className="status-pill">PTY connected</span>
        </header>

        <div
          className="terminal-grid"
          style={{ gridTemplateColumns: `${terminalSplit}fr 6px ${100 - terminalSplit}fr` }}
        >
          <TerminalPanel title={terminalSlots[0]} />
          <div
            className="resize-handle resize-handle-terminal"
            role="separator"
            aria-label="Resize terminals"
            aria-orientation="vertical"
            tabIndex={0}
            onPointerDown={beginTerminalResize}
          />
          <TerminalPanel title={terminalSlots[1]} />
        </div>
      </section>
    </main>
  );
}
