import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import { useCallback, useEffect, useRef, useState } from 'react';
import '@xterm/xterm/css/xterm.css';
import { terminalThemes, type DisplayThemeId } from '../theme';
import { appSettings, type TerminalProfileId } from '../../../shared/settings';

type TerminalPanelProps = {
  title: string;
  profile: TerminalProfileId;
  autoCommand?: string;
  canClose: boolean;
  displayTheme: DisplayThemeId;
  fontSize: number;
  onClose: () => void;
};

type ScrollbarMetrics = {
  visible: boolean;
  top: number;
  height: number;
};

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);

export default function TerminalPanel({
  title,
  profile,
  autoCommand,
  canClose,
  displayTheme,
  fontSize,
  onClose,
}: TerminalPanelProps): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const scrollbarTrackRef = useRef<HTMLDivElement | null>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const terminalIdRef = useRef<string | null>(null);
  const [scrollbarMetrics, setScrollbarMetrics] = useState<ScrollbarMetrics>({
    visible: false,
    top: 0,
    height: 100,
  });

  const updateScrollbar = useCallback((terminal: Terminal): void => {
    const buffer = terminal.buffer.active;
    const maxScrollLine = buffer.baseY;

    if (maxScrollLine <= 0) {
      setScrollbarMetrics({ visible: false, top: 0, height: 100 });
      return;
    }

    const thumbHeight = clamp((terminal.rows / (maxScrollLine + terminal.rows)) * 100, 8, 100);
    const thumbTop = (buffer.viewportY / maxScrollLine) * (100 - thumbHeight);
    setScrollbarMetrics({
      visible: true,
      top: clamp(thumbTop, 0, 100 - thumbHeight),
      height: thumbHeight,
    });
  }, []);

  const scrollToPointer = useCallback((clientY: number): void => {
    const terminal = terminalRef.current;
    const trackBounds = scrollbarTrackRef.current?.getBoundingClientRect();
    if (!terminal || !trackBounds) {
      return;
    }

    const maxScrollLine = terminal.buffer.active.baseY;
    const ratio = clamp((clientY - trackBounds.top) / trackBounds.height, 0, 1);
    terminal.scrollToLine(Math.round(maxScrollLine * ratio));
    updateScrollbar(terminal);
  }, [updateScrollbar]);

  const beginScrollbarDrag = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    scrollToPointer(event.clientY);

    const handlePointerMove = (moveEvent: PointerEvent): void => {
      scrollToPointer(moveEvent.clientY);
    };

    const stopDrag = (): void => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopDrag);
      window.removeEventListener('pointercancel', stopDrag);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
  }, [scrollToPointer]);

  useEffect(() => {
    if (!terminalRef.current) {
      return;
    }

    terminalRef.current.options.theme = terminalThemes[displayTheme];
    terminalRef.current.refresh(0, terminalRef.current.rows - 1);
  }, [displayTheme]);

  useEffect(() => {
    const terminal = terminalRef.current;
    if (!terminal) {
      return;
    }

    terminal.options.fontSize = fontSize;
    requestAnimationFrame(() => {
      fitAddonRef.current?.fit();
      terminal.refresh(0, terminal.rows - 1);
      updateScrollbar(terminal);

      if (terminalIdRef.current) {
        window.terminalApi.resize(terminalIdRef.current, terminal.cols, terminal.rows);
      }
    });
  }, [fontSize, updateScrollbar]);

  useEffect(() => {
    if (!containerRef.current) {
      return undefined;
    }

    let isDisposed = false;
    let autoCommandSent = false;
    const terminal = new Terminal({
      cursorBlink: true,
      fontFamily: appSettings.terminal.fontFamily,
      fontSize,
      scrollback: 5000,
      windowsMode: navigator.userAgent.includes('Windows'),
      theme: terminalThemes[displayTheme],
    });
    terminalRef.current = terminal;
    terminal.attachCustomKeyEventHandler((event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const isCopyShortcut = event.type === 'keydown' && (event.ctrlKey || event.metaKey) && key === 'c';

      if (!isCopyShortcut || !terminal.hasSelection()) {
        return true;
      }

      window.clipboardApi.writeText(terminal.getSelection());
      terminal.clearSelection();
      return false;
    });
    const fitAddon = new FitAddon();
    fitAddonRef.current = fitAddon;
    terminal.loadAddon(fitAddon);
    terminal.open(containerRef.current);

    let terminalId: string | null = null;
    let pendingDisposeTerminalId: string | null = null;
    const resizeObserver = new ResizeObserver(() => {
      requestAnimationFrame(() => {
        if (isDisposed) {
          return;
        }

        fitAddon.fit();
        terminal.refresh(0, terminal.rows - 1);
        updateScrollbar(terminal);
        if (terminalId) {
          window.terminalApi.resize(terminalId, terminal.cols, terminal.rows);
        }
      });
    });

    const unsubscribe = window.terminalApi.onData(({ id, data }) => {
      if (id === terminalId) {
        terminal.write(data);
      }
    });
    const scrollSubscription = terminal.onScroll(() => updateScrollbar(terminal));
    const parsedSubscription = terminal.onWriteParsed(() => updateScrollbar(terminal));

    terminal.onData((data) => {
      if (terminalId) {
        window.terminalApi.write(terminalId, data);
      }
    });

    window.terminalApi.create({ profile, title, autoCommand }).then(({ id }) => {
      if (isDisposed) {
        window.terminalApi.dispose(id);
        pendingDisposeTerminalId = id;
        return;
      }

      terminalId = id;
      terminalIdRef.current = id;
      fitAddon.fit();
      terminal.refresh(0, terminal.rows - 1);
      updateScrollbar(terminal);
      window.terminalApi.resize(id, terminal.cols, terminal.rows);
      terminal.focus();

      if (autoCommand && !autoCommandSent) {
        autoCommandSent = true;
        window.terminalApi.write(id, `${autoCommand}\r`);
      }
    });

    resizeObserver.observe(containerRef.current);

    return () => {
      isDisposed = true;
      resizeObserver.disconnect();
      unsubscribe();
      scrollSubscription.dispose();
      parsedSubscription.dispose();
      if (terminalId) {
        window.terminalApi.dispose(terminalId);
      }
      terminalIdRef.current = null;
      fitAddonRef.current = null;
      if (pendingDisposeTerminalId) {
        window.terminalApi.dispose(pendingDisposeTerminalId);
      }
      terminal.dispose();
      terminalRef.current = null;
    };
  }, [autoCommand, updateScrollbar]);

  return (
    <article className={`terminal-panel terminal-profile-${profile}`}>
      <header className="terminal-titlebar">
        <span className="terminal-title-label">[ {title} ]</span>
        <button
          type="button"
          className="terminal-close-button"
          aria-label={`Close ${title}`}
          disabled={!canClose}
          onClick={onClose}
        >
          X
        </button>
      </header>
      <div className="terminal-body">
        <div ref={containerRef} className="terminal-host" />
        <div
          ref={scrollbarTrackRef}
          className="terminal-scrollbar"
          role="scrollbar"
          aria-hidden={!scrollbarMetrics.visible}
          onPointerDown={beginScrollbarDrag}
        >
          {scrollbarMetrics.visible ? (
            <div
              className="terminal-scrollbar-thumb"
              style={{
                top: `${scrollbarMetrics.top}%`,
                height: `${scrollbarMetrics.height}%`,
              }}
            />
          ) : null}
        </div>
      </div>
    </article>
  );
}
