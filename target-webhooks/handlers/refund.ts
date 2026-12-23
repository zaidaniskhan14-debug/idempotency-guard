import { WebhookEvent, HandlerResponse, HandlerModule } from '../types.js';
import { globalLedger } from '../ledger.js';

export const refundHandler: HandlerModule = {
  name: 'refund',
  filePath: 'target-webhooks/handlers/refund.ts',
  category: 'billing',
  semanticPolicy: 'SAFE_AUTO_GUARD',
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
        receiptId: `rcpt-refund-${event.eventId}`,
        sideEffectCount: sideEffects,
        detail: `Refund processed for event ${event.eventId}`
      };

      globalLedger.saveCachedReceipt(this.name, event.eventId, response);
      return response;
    } finally {
      release();
    }
  }
};
