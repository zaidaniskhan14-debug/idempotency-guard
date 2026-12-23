export type HandlerStatus = 200 | 409 | 500;

export interface HandlerResponse<TReceipt = unknown> {
  status: HandlerStatus;
  replayed: boolean;
  receiptId: string;
  sideEffectCount: number;
  detail: string;
  receipt?: TReceipt;
}

export type SemanticPolicy = "SAFE_AUTO_GUARD" | "AMBIGUOUS_REQUIRE_SRE_POLICY";

export interface WebhookEvent<TPayload = unknown> {
  eventId: string;
  eventType: string;
  timestamp: number;
  payload: TPayload;
}

export interface HandlerModule {
  name: string;
  filePath: string;
  category: string;
  semanticPolicy: SemanticPolicy;
  execute(event: WebhookEvent): Promise<HandlerResponse>;
}
