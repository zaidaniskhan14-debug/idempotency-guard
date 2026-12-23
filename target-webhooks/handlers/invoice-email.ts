import { WebhookEvent, HandlerResponse, HandlerModule } from '../types.js';
import { globalLedger } from '../ledger.js';

export const invoiceEmailHandler: HandlerModule = {
  name: 'invoice-email',
  filePath: 'target-webhooks/handlers/invoice-email.ts',
  category: 'notification',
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
        receiptId: `rcpt-invoice-${event.eventId}`,
        sideEffectCount: sideEffects,
        detail: `Invoice email sent for event ${event.eventId}`
      };

      globalLedger.saveCachedReceipt(this.name, event.eventId, response);
      return response;
    } finally {
      release();
    }
  }
};
