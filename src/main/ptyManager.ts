import { randomUUID } from 'node:crypto';
import { spawn, type IPty } from 'node-pty';

export type TerminalSession = {
  id: string;
  write: (data: string) => void;
  resize: (cols: number, rows: number) => void;
  dispose: () => void;
};

type CreateTerminalSessionOptions = {
  cwd: string;
};

const sessions = new Map<string, { pty: IPty; session: TerminalSession }>();

function getDefaultShell(): string {
  if (process.platform === 'win32') {
    return process.env.ComSpec ?? 'powershell.exe';
  }

  return process.env.SHELL ?? '/bin/bash';
}

export function createTerminalSession(
  onData: (data: string) => void,
  options: CreateTerminalSessionOptions,
): TerminalSession {
  const id = randomUUID();
  const shell = getDefaultShell();
  const pty = spawn(shell, [], {
    name: 'xterm-256color',
    cols: 80,
    rows: 24,
    cwd: options.cwd,
    env: {
      ...process.env,
      CLAUDE_CODE_NO_FLICKER: process.env.CLAUDE_CODE_NO_FLICKER ?? '1',
      TERM_PROGRAM: 'MultyTerminalForAICowork',
    },
  });

  const dataSubscription = pty.onData(onData);
  const exitSubscription = pty.onExit(() => {
    sessions.delete(id);
    dataSubscription.dispose();
    exitSubscription.dispose();
  });

  const session: TerminalSession = {
    id,
    write: (data) => pty.write(data),
    resize: (cols, rows) => pty.resize(cols, rows),
    dispose: () => {
      dataSubscription.dispose();
      exitSubscription.dispose();
      sessions.delete(id);
      pty.kill();
    },
  };

  sessions.set(id, { pty, session });
  return session;
}

export function getTerminalSession(id: string): TerminalSession | undefined {
  return sessions.get(id)?.session;
}

export function disposeAllTerminalSessions(): void {
  for (const { session } of [...sessions.values()]) {
    session.dispose();
  }

  sessions.clear();
}
