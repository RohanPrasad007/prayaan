export type PaymentMethodType = 'upi' | 'neft' | 'rtgs';

export type PaymentStatusType =
  | 'simulated_success'
  | 'simulated_pending'
  | 'simulated_failed'
  | 'simulated_refunded';

export interface OrderPaymentRecord {
  id: string; // e.g. pay-ord-801
  orderId: string;
  purpose: 'order_advance' | 'order_balance';
  amount: number;
  amountMinor?: string; // Exact API paise for display; never infer a seller allocation
  currency: 'INR';
  method: PaymentMethodType;
  status: PaymentStatusType;
  disclaimer: 'DEMO — NO REAL MONEY MOVED';
  transactionReference: string; // e.g. DEMO-UPI-20261031-4829
  paidAt: string;
  notes?: string;
}

export interface SubscriptionPaymentRecord {
  id: string; // e.g. pay-sub-901
  vendorId: string;
  planId: string;
  purpose: 'subscription';
  amount: number;
  currency: 'INR';
  method: PaymentMethodType;
  status: PaymentStatusType;
  disclaimer: 'DEMO — NO REAL MONEY MOVED';
  transactionReference: string; // e.g. DEMO-SUB-20261031-1029
  paidAt: string;
  billingPeriodDays: number;
}
