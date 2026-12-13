'use client';
import { FleetBankBeneficiary } from '@/features/bank/FreightBankPayments';
export default function FreightPaymentsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Carrier bank payments</h1>
      <FleetBankBeneficiary />
      <p>
        Open a transport request to inspect its freight instruction and confirm
        matching bank credit.
      </p>
    </div>
  );
}
