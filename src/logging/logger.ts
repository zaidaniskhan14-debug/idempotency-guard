import fs from "node:fs";
import path from "node:path";

export type LogTag =
  | "SHIFT"
  | "AUDITOR"
  | "FIXER"
  | "TIRION"
  | "GATE"
  | "RESTART"
  | "ROLLBACK"
  | "POLICY_HOLD"
  | "REPORT";

export interface Logger {
  log(tag: LogTag, message: string): void;
}

const RUNS_DIR = path.resolve("runs");
const LOG_FILE = path.join(RUNS_DIR, "night-shift.log");

function ensureRunsDir(): void {
  if (!fs.existsSync(RUNS_DIR)) {
    fs.mkdirSync(RUNS_DIR, { recursive: true });
  }
}

export function createLogger(): Logger {
  ensureRunsDir();
  return {
    log(tag: LogTag, message: string): void {
      const timestamp = new Date().toISOString();
      const line = `${timestamp} [${tag}] ${message}\n`;
      try {
        fs.appendFileSync(LOG_FILE, line, "utf8");
      } catch {
        // ignore write errors to log file
      }
      process.stdout.write(line);
    }
  };
}
