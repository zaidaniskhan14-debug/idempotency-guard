import fs from "node:fs";
import path from "node:path";
import constants from "../constants.js";

export type RunMode = "fast" | "overnight";

export type HandlerStatus =
  | "PENDING"
  | "IN_PROGRESS"
  | "FIXED"
  | "NEEDS_SRE_POLICY"
  | "FAILED_REVERTED";

export type PatchSource =
  | "tirion-cli"
  | "deterministic-fallback"
  | "policy-hold"
  | "none";

export interface CrashRecoveryEvent {
  stoppedAt: string;
  resumedAt: string;
}

export interface HandlerCheckpoint {
  handlerId: string;
  status: HandlerStatus;
  attempts: number;
  lastAttemptAt?: string;
  patchSource: PatchSource;
  error?: string;
}

export interface CheckpointState {
  runId: string;
  mode: RunMode;
  startedAt: string;
  updatedAt: string;
  completedAt: string | null;
  restartCount: number;
  crashHistory: CrashRecoveryEvent[];
  handlers: Record<string, HandlerCheckpoint>;
}

export interface MemoryOutcome {
  id: string;
  timestamp: string;
  success: boolean;
  details: Record<string, unknown>;
}

const STATE_DIR = path.resolve("state");
const CHECKPOINT_FILE = path.join(STATE_DIR, "checkpoint.json");
const CHECKPOINT_TMP = path.join(STATE_DIR, "checkpoint.tmp.json");
const MEMORY_OUTCOMES_FILE = path.join(STATE_DIR, "omega-memory.json");

function ensureStateDir(): void {
  if (!fs.existsSync(STATE_DIR)) {
    fs.mkdirSync(STATE_DIR, { recursive: true });
  }
}

export function writeCheckpointAtomically(state: CheckpointState): void {
  ensureStateDir();
  state.updatedAt = new Date().toISOString();
  const data = JSON.stringify(state, null, 2);
  const fd = fs.openSync(CHECKPOINT_TMP, "w");
  try {
    fs.writeSync(fd, data);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(CHECKPOINT_TMP, CHECKPOINT_FILE);
}

export function loadOrInitializeCheckpoint(
  mode: RunMode,
  defaultHandlers: string[] = []
): CheckpointState {
  ensureStateDir();
  const now = new Date().toISOString();

  if (fs.existsSync(CHECKPOINT_FILE)) {
    try {
      const content = fs.readFileSync(CHECKPOINT_FILE, "utf8");
      const state = JSON.parse(content) as CheckpointState;
      const resumedAt = now;
      const stoppedAt = state.updatedAt || resumedAt;

      state.restartCount = (state.restartCount || 0) + 1;
      if (!state.crashHistory) {
        state.crashHistory = [];
      }
      state.crashHistory.push({ stoppedAt, resumedAt });

      for (const key of Object.keys(state.handlers)) {
        const h = state.handlers[key];
        if (h.status === "IN_PROGRESS") {
          h.status = "PENDING";
        }
      }

      for (const id of defaultHandlers) {
        if (!state.handlers[id]) {
          state.handlers[id] = {
            handlerId: id,
            status: "PENDING",
            attempts: 0,
            patchSource: "none"
          };
        }
      }

      writeCheckpointAtomically(state);
      return state;
    } catch {
      // fallback to initialize if corrupted
    }
  }

  const handlers: Record<string, HandlerCheckpoint> = {};
  for (const id of defaultHandlers) {
    handlers[id] = {
      handlerId: id,
      status: "PENDING",
      attempts: 0,
      patchSource: "none"
    };
  }

  const initialState: CheckpointState = {
    runId: `run-${Date.now()}`,
    mode,
    startedAt: now,
    updatedAt: now,
    completedAt: null,
    restartCount: 0,
    crashHistory: [],
    handlers
  };

  writeCheckpointAtomically(initialState);
  return initialState;
}

export function recordMemoryOutcome(outcome: MemoryOutcome): void {
  ensureStateDir();
  let outcomes: MemoryOutcome[] = [];
  if (fs.existsSync(MEMORY_OUTCOMES_FILE)) {
    try {
      const content = fs.readFileSync(MEMORY_OUTCOMES_FILE, "utf8");
      outcomes = JSON.parse(content) as MemoryOutcome[];
    } catch {
      outcomes = [];
    }
  }
  outcomes.push(outcome);
  const fd = fs.openSync(MEMORY_OUTCOMES_FILE, "w");
  try {
    fs.writeSync(fd, JSON.stringify(outcomes, null, 2));
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
}

export function listMemoryOutcomes(): MemoryOutcome[] {
  if (!fs.existsSync(MEMORY_OUTCOMES_FILE)) {
    return [];
  }
  try {
    const content = fs.readFileSync(MEMORY_OUTCOMES_FILE, "utf8");
    return JSON.parse(content) as MemoryOutcome[];
  } catch {
    return [];
  }
}
