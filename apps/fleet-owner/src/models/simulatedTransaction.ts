import { UUID, ISODateString, CurrencyCode, formatINR } from './common';

export type PaymentMethod = 'UPI' | 'CARD' | 'NET_BANKING';
export type TransactionStatus = 'CONFIRMED' | 'PENDING' | 'FAILED' | 'CANCELLED';

export interface SimulatedTransaction {
  id: UUID;
  publicRef: string; // e.g. "SW-PAY-0001"
  subscriptionId: UUID;
  driverId?: string; // Driver association (PRD 5.20)
  driverName?: string; // Driver name display (PRD 5.20, 5.27)
  method: PaymentMethod;
  amountMinor: number; // e.g. 89900 = ₹899
  currency: CurrencyCode;
  formattedAmount: string; // "₹899"
  status: TransactionStatus;
  isDemo: true; // Always true for simulated demo transactions per PRD
  notes?: string;
  createdAt: ISODateString; // e.g. "2026-10-31T09:12:00Z"
  dateDisplay: string; // e.g. "31 Oct 2026"
}

export function createSimulatedTransaction(params: {
  subscriptionId: UUID;
  driverId?: string;
  driverName?: string;
  method: PaymentMethod;
  amountMinor?: number;
  status?: TransactionStatus;
  notes?: string;
}): SimulatedTransaction {
  const amountMinor = params.amountMinor ?? 89900;
  const now = new Date();
  const counter = Math.floor(1000 + Math.random() * 9000);

  return {
    id: `tx-${Date.now()}-${counter}`,
    publicRef: `SW-PAY-${counter}`,
    subscriptionId: params.subscriptionId,
    driverId: params.driverId,
    driverName: params.driverName,
    method: params.method,
    amountMinor,
    currency: 'INR',
    formattedAmount: formatINR(amountMinor),
    status: params.status ?? 'CONFIRMED',
    isDemo: true,
    notes: params.notes,
    createdAt: now.toISOString(),
    dateDisplay: now.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
  };
}

