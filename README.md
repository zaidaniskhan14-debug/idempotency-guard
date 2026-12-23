# Idempotency Guard &mdash; Autonomous SRE Night Shift

An autonomous SRE automation framework designed to detect, remediate, and verify webhook idempotency violations, concurrent race conditions, and duplicate side effects across financial and inventory transaction handlers.

---

## 🕒 The 3:00 AM Duplicate Webhook Problem

At 3:00 AM, high-throughput webhook retries from payment processors and inventory gateways can cause duplicate deliveries due to network timeouts or concurrent worker spikes. Without strict idempotency guards, this leads to duplicate charges, double refunds, and inventory under-allocation.

**Idempotency Guard** automatically audits transaction handlers, applies robust cryptographic ledger checks and in-flight locks, verifies correctness through fault-injection test harnesses, and records compliance states.

---

## 🛡️ Blast-Radius Locks &amp; SRE Policy

- **`main` Untouched:** All remediation work and branch isolation are strictly enforced on `night-shift/idempotency-fixes`. The `main` branch is protected against direct writes.
- **Honest Restraint (`audit-log-append.ts`):** `audit-log-append.ts` is explicitly marked `NEEDS_SRE_POLICY`. Immutable append-only audit logs require compliance review rather than automatic deduplication mutation. Automated fixes are refused to preserve audit integrity.

---

## 📊 ASCII Pipeline Diagram

```text
 [ Webhook Event ]
        │
        ▼
 ┌───────────────┐
 │ Audit Next    │ ──( Pass / Fail Fault Harness )
 └───────────────┘
        │
        ▼
 ┌───────────────┐
 │ Tirion CLI /  │ ──( If Tirion fails, apply Deterministic Fallback )
 │ Fixer Agent   │
 └───────────────┘
        │
        ▼
 ┌───────────────┐
 │ Build &amp; Test  │ ──( npm run build &amp; fault-harness verification )
 └───────────────┘
        │
        ├───────────────────────────────┐
        ▼ (Success)                     ▼ (Policy Hold)
 ┌───────────────┐               ┌───────────────┐
 │ Commit &amp; Sync │               │ NEEDS_SRE_    │
 │ Checkpoint    │               │ POLICY Hold   │
 └───────────────┘               └───────────────┘
        │                               │
        └───────────────┬───────────────┘
                        ▼
         ┌─────────────────────────────┐
         │ Generate Morning HTML Report│
         │ (runs/morning-report.html)  │
         └─────────────────────────────┘
```

---

## ⚙️ Setup &amp; Installation

Requires **Node.js &gt;= 22.18.0** and npm.

```bash
# Install dependencies
npm install
```

---

## 🚀 Usage &amp; Commands

### Build Project
```bash
npm run build
```

### Run Fault Tests
```bash
npm run test:faults
```

### Run Night Shift (Fast Mode - 5s intervals)
```bash
npm run start -- --fast
```
*Note: Test pull-the-plug resilience by pressing `Ctrl+C` midway &mdash; state flushes atomically to `state/checkpoint.json` without corruption.*

### Run Overnight Shift (5 x 73 min continuous log in `runs/night-shift.log`)
```bash
npm run start -- --overnight
```

---

## 🤖 AI &amp; SRE Tools Used

- **Tirion Autonomous Agent:** Core autonomous SRE coding agent runner.
- **Future AGI Omega packages:** `@future-agi/omega-core`, `@future-agi/omega-sdk`, `@future-agi/omega-memory`.
- **SonarQube Cloud:** Static analysis, quality gates, and code cleanliness monitoring.

## Run Log Transparency

All timestamps inside `runs/night-shift.log` are unmodified real execution logs from Windows 10 (including the cross-platform `npm.cmd` fix and free-tier Gemini rate-limit fallback transitions).

## Run Log Transparency

All timestamps inside `runs/night-shift.log` are unmodified real execution logs from Windows 10 (including the cross-platform `npm.cmd` fix and free-tier Gemini rate-limit fallback transitions).

## Run Log Transparency

All timestamps inside `runs/night-shift.log` are unmodified real execution logs from Windows 10 (including the cross-platform `npm.cmd` fix and free-tier Gemini rate-limit fallback transitions).

## Run Log Transparency

All timestamps inside `runs/night-shift.log` are unmodified real execution logs from Windows 10 (including the cross-platform `npm.cmd` fix and free-tier Gemini rate-limit fallback transitions).

## Run Log Transparency

All timestamps inside `runs/night-shift.log` are unmodified real execution logs from Windows 10 (including the cross-platform `npm.cmd` fix and free-tier Gemini rate-limit fallback transitions).
