import { runCommand } from '../git/branch-guard.js';
import { writeCheckpointAtomically } from '../state/checkpoint.js';

export const FailureAuditorAgent = {
  name: 'FailureAuditorAgent',
  version: '1.0.0',
};

const HANDLER_ORDER = [
  'payment-charge',
  'order-create',
  'subscription-renew',
  'audit-log-append',
];

export async function auditNextHandlers(state: any, logger: any): Promise<string[]> {
  const failingHandlers: string[] = [];
  if (!state.handlers) {
    state.handlers = {};
  }

  for (const handler of HANDLER_ORDER) {
    const handlerState = state.handlers[handler];
    if (handlerState === 'FIXED' || handlerState === 'NEEDS_SRE_POLICY') {
      continue;
    }

    logger.log(`[AUDITOR] Auditing handler: ${handler}`);
    try {
      await runCommand('node', ['dist/target-webhooks/fault-harness.js', '--handler', handler], 60000);
      state.handlers[handler] = 'PASSED';
    } catch (err: any) {
      logger.log("AUDITOR", `[AUDITOR] Handler ${handler} failed audit: ${err.message}`);
      state.handlers[handler] = 'FAILED';
      failingHandlers.push(handler);
    }
  }

  await writeCheckpointAtomically(state);
  return failingHandlers;
}
