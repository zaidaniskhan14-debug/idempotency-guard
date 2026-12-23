import { WebhookEvent, HandlerResponse, HandlerModule } from '../types.js';
import { globalLedger } from '../ledger.js';

export const chargeHandler: HandlerModule = {
  name: 'charge',
  filePath: 'target-webhooks/handlers/charge.ts',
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

      // Unhardened: increments side effect count directly without idempotency check before side effect
      const sideEffects = globalLedger.recordSideEffect(this.name, event.eventId);
      
      const response: HandlerResponse = {
        status: 200,
        replayed: false,
        receiptId: `rcpt-charge-${event.eventId}`,
        sideEffectCount: sideEffects,
        detail: `Charged successfully for event ${event.eventId}`
      };

      globalLedger.saveCachedReceipt(this.name, event.eventId, response);
      return response;
    } finally {
      release();
    }
  }
};
