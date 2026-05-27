import TerminalPanel from './components/TerminalPanel';

const workspaceItems = ['DOC', 'GEMINI.md', 'project_state.json', 'package.json'];
const terminalSlots = ['Manager', 'Worker A'];

export default function App(): React.JSX.Element {
  return (
    <main className="app-shell">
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

      <section className="terminal-workbench" aria-label="Terminal grid">
        <header className="workbench-header">
          <div>
            <span className="project-kicker">Phase 1</span>
            <h2>AI Cowork Terminals</h2>
          </div>
          <span className="status-pill">PTY connected</span>
        </header>

        <div className="terminal-grid">
          {terminalSlots.map((title) => (
            <TerminalPanel key={title} title={title} />
          ))}
        </div>
      </section>
    </main>
  );
}
