export type IntegrationMode = 'LIVE' | 'SANDBOX' | 'DEMO' | 'DISABLED';

export type IntegrationOutcome = {
  status: 'SUCCESS' | 'REJECTED' | 'UNAVAILABLE';
  sourceFreshness: 'LIVE' | 'SANDBOX' | 'DEMO' | 'UNAVAILABLE';
  safeReasonCode?: string;
  providerReference?: string;
};

export type IntegrationCommand = {
  jobId: string;
  correlationId: string;
  idempotencyKey: string | null;
  providerCode: string;
  integrationType: string;
  mode: IntegrationMode;
};

export interface IntegrationAdapter {
  execute(command: IntegrationCommand): Promise<IntegrationOutcome>;
}

export class IntegrationAdapterError extends Error {
  constructor(
    readonly safeCode: string,
    readonly retryable: boolean,
  ) {
    super(safeCode);
  }
}

export function resolveAdapter(
  _providerCode: string,
  _integrationType: string,
): IntegrationAdapter | undefined {
  return undefined;
}
