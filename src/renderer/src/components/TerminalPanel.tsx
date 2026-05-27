import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import { useEffect, useRef } from 'react';
import '@xterm/xterm/css/xterm.css';

type TerminalPanelProps = {
  title: string;
};

export default function TerminalPanel({ title }: TerminalPanelProps): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!containerRef.current) {
      return undefined;
    }

    const terminal = new Terminal({
      cursorBlink: true,
      fontFamily: 'Cascadia Mono, Consolas, monospace',
      fontSize: 13,
      theme: {
        background: '#0b1020',
        foreground: '#d1d5db',
        cursor: '#f8fafc',
        selectionBackground: '#374151',
      },
    });
    const fitAddon = new FitAddon();
    terminal.loadAddon(fitAddon);
    terminal.open(containerRef.current);

    let terminalId: string | null = null;
    const resizeObserver = new ResizeObserver(() => {
      fitAddon.fit();
      if (terminalId) {
        window.terminalApi.resize(terminalId, terminal.cols, terminal.rows);
      }
    });

    const unsubscribe = window.terminalApi.onData(({ id, data }) => {
      if (id === terminalId) {
        terminal.write(data);
      }
    });

    terminal.onData((data) => {
      if (terminalId) {
        window.terminalApi.write(terminalId, data);
      }
    });

    window.terminalApi.create().then(({ id }) => {
      terminalId = id;
      fitAddon.fit();
      window.terminalApi.resize(id, terminal.cols, terminal.rows);
      terminal.focus();
    });

    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      unsubscribe();
      if (terminalId) {
        window.terminalApi.dispose(terminalId);
      }
      terminal.dispose();
    };
  }, []);

  return (
    <article className="terminal-panel">
      <header className="terminal-titlebar">
        <span>{title}</span>
      </header>
      <div ref={containerRef} className="terminal-host" />
    </article>
  );
}
