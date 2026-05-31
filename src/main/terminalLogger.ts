import { appendFileSync, createWriteStream, mkdirSync, type WriteStream } from 'node:fs';
import { join } from 'node:path';

type TerminalSessionMetadata = {
  sessionId: string;
  title: string;
  profile: string;
  cwd: string;
  autoCommand?: string;
};

type TerminalStartedEvent = TerminalSessionMetadata & {
  type: 'started';
  logFile: string;
  startedAt: string;
};

type TerminalEndedEvent = {
  type: 'ended';
  sessionId: string;
  endedAt: string;
  exitCode?: number | null;
};

export type TerminalLogSession = {
  write: (data: string) => void;
  end: (exitCode?: number | null) => void;
};

function getDateFolderName(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function appendJsonLine(logsRootPath: string, event: TerminalStartedEvent | TerminalEndedEvent): void {
  mkdirSync(logsRootPath, { recursive: true });
  appendFileSync(join(logsRootPath, 'sessions.jsonl'), `${JSON.stringify(event)}\n`, 'utf-8');
}

export function getLogsRootPath(userDataPath: string): string {
  return join(userDataPath, 'logs');
}

export function createTerminalLogSession(
  logsRootPath: string,
  metadata: TerminalSessionMetadata,
): TerminalLogSession {
  const startedAt = new Date();
  const dateFolder = getDateFolderName(startedAt);
  const logFile = join(dateFolder, `${metadata.sessionId}.log`);
  const absoluteLogFile = join(logsRootPath, logFile);
  let stream: WriteStream | null = null;
  let ended = false;

  try {
    mkdirSync(join(logsRootPath, dateFolder), { recursive: true });
    appendJsonLine(logsRootPath, {
      type: 'started',
      ...metadata,
      logFile,
      startedAt: startedAt.toISOString(),
    });
    stream = createWriteStream(absoluteLogFile, { flags: 'a', encoding: 'utf-8' });
  } catch (error) {
    console.error('Failed to initialize terminal log session', error);
  }

  return {
    write: (data) => {
      stream?.write(data);
    },
    end: (exitCode) => {
      if (ended) {
        return;
      }

      ended = true;
      appendJsonLine(logsRootPath, {
        type: 'ended',
        sessionId: metadata.sessionId,
        endedAt: new Date().toISOString(),
        exitCode,
      });
      stream?.end();
      stream = null;
    },
  };
}
