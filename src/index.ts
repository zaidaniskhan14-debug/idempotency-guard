import fs from "node:fs";
import path from "node:path";
import { CheckpointState, RunMode, loadOrInitializeCheckpoint, writeCheckpointAtomically } from "./state/checkpoint.js";
import { createLogger, Logger } from "./logging/logger.js";
import { ensureRemediationBranch } from "./git/branch-guard.js";
import { auditNextHandlers } from "./agents/auditor.js";
import { fixSingleHandler } from "./agents/fixer.js";
import { generateMorningReport } from "./report.js";
import { FAST_INTERVAL_MS, OVERNIGHT_INTERVAL_MS, TARGET_BRANCH, PROTECTED_BRANCH, HANDLER_ORDER } from "./constants.js";

function parseArgs(): { mode: RunMode; intervalMs: number } {
  const args = process.argv.slice(2);
  let mode: RunMode = "fast";
  let intervalMs = FAST_INTERVAL_MS;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--overnight") {
      mode = "overnight";
      intervalMs = OVERNIGHT_INTERVAL_MS;
    } else if (arg === "--fast") {
      mode = "fast";
      intervalMs = FAST_INTERVAL_MS;
    }
  }
  return { mode, intervalMs };
}

async function sleep(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

async function main() {
  const { mode } = parseArgs();
  const logger = createLogger();

  const checkpointDir = path.resolve("state");
  if (!fs.existsSync(checkpointDir)) {
    fs.mkdirSync(checkpointDir, { recursive: true });
  }

  const checkpointFile = path.join(checkpointDir, "checkpoint.json");
  const isResumed = fs.existsSync(checkpointFile);

  const state = loadOrInitializeCheckpoint(mode, [...HANDLER_ORDER]);
  if (isResumed) {
    logger.log("RESTART", `Resumed run ${state.runId} from checkpoint (restart count: ${state.restartCount})`);
  } else {
    logger.log("SHIFT", `Started new night shift run ${state.runId} in ${mode} mode`);
  }

  const abortController = new AbortController();

  const handleSignal = (signalName: string) => {
    logger.log("SHIFT", `Received ${signalName}, shutting down gracefully...`);
    abortController.abort();
    try {
      writeCheckpointAtomically(state);
      logger.log("SHIFT", "Checkpoint flushed atomically on shutdown.");
    } catch (err: any) {
      logger.log("SHIFT", `Failed to flush checkpoint on shutdown: ${err.message}`);
    }
    process.exit(0);
  };

  process.on("SIGINT", () => handleSignal("SIGINT"));
  process.on("SIGTERM", () => handleSignal("SIGTERM"));

  try {
    await ensureRemediationBranch(TARGET_BRANCH, PROTECTED_BRANCH);
    logger.log("GATE", `Branch guard active. On remediation branch: ${TARGET_BRANCH}`);

    await auditNextHandlers(state, logger);
    writeCheckpointAtomically(state);

    const handlersList = HANDLER_ORDER;
    for (let i = 0; i < handlersList.length; i++) {
      if (abortController.signal.aborted) break;
      const handlerName = handlersList[i];
      const hState = state.handlers[handlerName];

      if (hState && (hState.status === "FIXED" || hState.status === "NEEDS_SRE_POLICY")) {
        logger.log("SHIFT", `Handler ${handlerName} already completed (${hState.status || hState}), skipping.`);
        continue;
      }

      try {
        await fixSingleHandler(handlerName, state, logger);
      } catch (err: any) {
        logger.log("FIXER", `Error fixing handler ${handlerName}: ${err.message}`);
      }

      writeCheckpointAtomically(state);

      if (i < handlersList.length - 1 && !abortController.signal.aborted) {
        await sleep(2000, abortController.signal);
      }
    }

    state.completedAt = new Date().toISOString();
    writeCheckpointAtomically(state);

    generateMorningReport(state, logger);
    logger.log("REPORT", "Night shift completed successfully.");
  } catch (err: any) {
    logger.log("SHIFT", `Fatal error in night shift runner: ${err.message}`);
    state.completedAt = new Date().toISOString();
    writeCheckpointAtomically(state);
    generateMorningReport(state, logger);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal unhandled error:", err);
  process.exit(1);
});
