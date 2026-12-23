export const CHECKPOINT_DIR = "state";
export const CHECKPOINT_FILE = "state/checkpoint.json";
export const CHECKPOINT_TMP_FILE = "state/checkpoint.tmp.json";
export const OMEGA_MEMORY_FILE = "state/omega-memory.json";
export const RUNS_DIR = "runs";
export const NIGHT_SHIFT_LOG_FILE = "runs/night-shift.log";
export const MORNING_REPORT_HTML_FILE = "runs/morning-report.html";
export const TARGET_BRANCH = "night-shift/idempotency-fixes";
export const PROTECTED_BRANCH = "main";
export const FAST_INTERVAL_MS = 5000;
export const OVERNIGHT_INTERVAL_MS = 72 * 60 * 1000;

export const HANDLER_ORDER = [
  "charge",
  "refund",
  "invoice-email",
  "inventory-reserve",
  "shipment-dispatch",
  "audit-log-append",
] as const;

export const POLICY_HOLD_HANDLERS = new Set(["audit-log-append"]);
