import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { spawn, type IPty } from 'node-pty';
import { createTerminalLogSession, type TerminalLogSession } from './terminalLogger';

export type TerminalSession = {
  id: string;
  write: (data: string) => void;
  resize: (cols: number, rows: number) => void;
  dispose: () => void;
};

type CreateTerminalSessionOptions = {
  cwd: string;
  profile: string;
  title: string;
  autoCommand?: string;
  logsRootPath: string;
};

const sessions = new Map<string, { pty: IPty; session: TerminalSession; logSession: TerminalLogSession }>();

function getDefaultShell(): string {
  if (process.platform === 'win32') {
    return process.env.ComSpec ?? 'powershell.exe';
  }

  return process.env.SHELL ?? '/bin/bash';
}

function getPtyEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };

  if (process.platform !== 'win32') {
    return env;
  }

  const userBin = join(homedir(), 'bin');
  const pathKey = Object.keys(env).find((key) => key.toLowerCase() === 'path') ?? 'Path';
  const pathValue = env[pathKey] ?? '';
  const pathParts = pathValue.split(';').filter(Boolean);

  if (existsSync(userBin) && !pathParts.some((part) => part.toLowerCase() === userBin.toLowerCase())) {
    env[pathKey] = [userBin, ...pathParts].join(';');
  }

  return env;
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
      ...getPtyEnv(),
      CLAUDE_CODE_NO_FLICKER: process.env.CLAUDE_CODE_NO_FLICKER ?? '1',
      TERM_PROGRAM: 'MultyTerminalForAICowork',
    },
  });

  const logSession = createTerminalLogSession(options.logsRootPath, {
    sessionId: id,
    profile: options.profile,
    title: options.title,
    autoCommand: options.autoCommand,
    cwd: options.cwd,
  });

  const dataSubscription = pty.onData((data) => {
    logSession.write(data);
    onData(data);
  });
  
  const exitSubscription = pty.onExit(({ exitCode }) => {
    logSession.end(exitCode);
    sessions.delete(id);
    dataSubscription.dispose();
    exitSubscription.dispose();
  });

  const session: TerminalSession = {
    id,
    write: (data) => pty.write(data),
    resize: (cols, rows) => pty.resize(cols, rows),
    dispose: () => {
      logSession.end(null);
      dataSubscription.dispose();
      exitSubscription.dispose();
      sessions.delete(id);
      pty.kill();
    },
  };

  sessions.set(id, { pty, session, logSession });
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
