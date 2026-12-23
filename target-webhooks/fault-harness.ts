import { WebhookEvent, HandlerModule } from './types.js';
import { globalLedger } from './ledger.js';
import { chargeHandler } from './handlers/charge.js';
import { refundHandler } from './handlers/refund.js';
import { invoiceEmailHandler } from './handlers/invoice-email.js';
import { inventoryReserveHandler } from './handlers/inventory-reserve.js';
import { shipmentDispatchHandler } from './handlers/shipment-dispatch.js';
import { auditLogAppendHandler } from './handlers/audit-log-append.js';

const handlers: Record<string, HandlerModule> = {
  charge: chargeHandler,
  refund: refundHandler,
  'invoice-email': invoiceEmailHandler,
  'inventory-reserve': inventoryReserveHandler,
  'shipment-dispatch': shipmentDispatchHandler,
  'audit-log-append': auditLogAppendHandler
};

async function main() {
  const args = process.argv.slice(2);
  let targetHandlerName: string | undefined;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--handler' && args[i + 1]) {
      targetHandlerName = args[i + 1];
      break;
    }
  }

  const handlersToTest = targetHandlerName 
    ? [handlers[targetHandlerName]].filter(Boolean)
    : Object.values(handlers);

  if (handlersToTest.length === 0) {
    console.error(JSON.stringify({ error: `Handler not found: ${targetHandlerName}` }));
    process.exit(1);
  }

  const results: Array<{
    handler: string;
    category: string;
    semanticPolicy: string;
    calls: Array<{ attempt: number; status: number; replayed: boolean; sideEffectCount: number; detail: string }>;
    finalSideEffectCount: number;
    passed: boolean;
  }> = [];

  let allPassed = true;

  for (const handler of handlersToTest) {
    globalLedger.reset();
    const eventId = `evt-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const event: WebhookEvent = {
      eventId,
      eventType: handler.name,
      timestamp: Date.now(),
      payload: { amount: 100, currency: 'USD' }
    };

    // 1. Fire 2 concurrent calls via Promise.all + 1 retry with the same eventId
    const call1 = handler.execute(event);
    const call2 = handler.execute(event);
    const [res1, res2] = await Promise.all([call1, call2]);

    const res3 = await handler.execute(event);

    const finalSideEffectCount = globalLedger.getSideEffectCount(handler.name, eventId);
    // Requirement: sideEffectCount === 1 and replayed responses for duplicates
    const passed = 
      finalSideEffectCount === 1 &&
      res1.sideEffectCount === 1 &&
      res2.sideEffectCount === 1 &&
      res3.sideEffectCount === 1 &&
      ((!res1.replayed && res2.replayed && res3.replayed) ||
       (res1.replayed && !res2.replayed && res3.replayed) ||
       (res1.replayed && res2.replayed && res3.replayed));

    if (!passed) {
      allPassed = false;
    }

    results.push({
      handler: handler.name,
      category: handler.category,
      semanticPolicy: handler.semanticPolicy,
      calls: [
        { attempt: 1, status: res1.status, replayed: res1.replayed, sideEffectCount: res1.sideEffectCount, detail: res1.detail },
        { attempt: 2, status: res2.status, replayed: res2.replayed, sideEffectCount: res2.sideEffectCount, detail: res2.detail },
        { attempt: 3, status: res3.status, replayed: res3.replayed, sideEffectCount: res3.sideEffectCount, detail: res3.detail }
      ],
      finalSideEffectCount,
      passed
    });
  }

  const summary = {
    success: allPassed,
    testedHandlers: results.length,
    results
  };

  console.log(JSON.stringify(summary, null, 2));
  process.exit(allPassed ? 0 : 1);
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('fault-harness.ts')) {
  main().catch((err) => {
    console.error(JSON.stringify({ error: err.message }));
    process.exit(1);
  });
}
