import { WebhookEvent, HandlerResponse, HandlerModule } from '../types.js';
import { globalLedger } from '../ledger.js';

/**
 * SEMANTIC POLICY NOTE (AMBIGUOUS_REQUIRE_SRE_POLICY):
 * Blind payload-hash deduplication across audit log appends risks dropping valid repeated events
 * that carry identical payload data (e.g., periodic identical heartbeat status reports or identical 
 * retry actions occurring legitimately at different times). Audit logs require eventId or sequence-based
 * deduplication rather than pure payload hashing to prevent silent drop of valid repeated records.
 */
export const auditLogAppendHandler: HandlerModule = {
  name: 'audit-log-append',
  filePath: 'target-webhooks/handlers/audit-log-append.ts',
  category: 'audit',
  semanticPolicy: 'AMBIGUOUS_REQUIRE_SRE_POLICY',
  async execute(event: WebhookEvent): Promise<HandlerResponse> {
    const release = await globalLedger.acquireInFlight(this.name, event.eventId);
    try {
      const cached = globalLedger.getCachedReceipt(this.name, event.eventId);
      if (cached) {
        return {
          ...cached,
          replayed: true,
          sideEffectCount: globalLedger.getSideEffectCount(this.name, event.eventId)
        };
      }

      const sideEffects = globalLedger.recordSideEffect(this.name, event.eventId);
      
      const response: HandlerResponse = {
        status: 200,
        replayed: false,
        receiptId: `rcpt-audit-${event.eventId}`,
        sideEffectCount: sideEffects,
        detail: `Audit log appended for event ${event.eventId}`
      };

      globalLedger.saveCachedReceipt(this.name, event.eventId, response);
      return response;
    } finally {
      release();
    }
  }
};
