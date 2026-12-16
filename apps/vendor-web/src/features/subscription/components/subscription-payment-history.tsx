'use client';
import { useWorkflowCounts } from '@vt/i18n/react';

import React from 'react';
import {
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Clock,
  FileText,
} from 'lucide-react';
import { SubscriptionPaymentRecord } from '@/types/payment';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import {
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

interface SubscriptionPaymentHistoryProps {
  payments: SubscriptionPaymentRecord[];
}

export function SubscriptionPaymentHistory({
  payments,
}: SubscriptionPaymentHistoryProps) {
  const workflowCount = useWorkflowCounts();

  const workflowLocale = useWorkflowLocale();

  const vt = useWorkflowMessages();

  if (payments.length === 0) {
    return (
      <div className="rounded-lg border border-[#D7E4DC] bg-white p-6 text-center font-mono text-xs text-[#526A5B]">
        {vt('m53a17af82051')}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-space flex items-center gap-2 text-sm font-bold tracking-wide text-[#112218] uppercase">
          <FileText className="h-4 w-4 text-[#165B33]" />
          {vt('ma589410b9081')}
        </h3>
        <span className="font-mono text-[10px] text-[#526A5B]">
          {workflowCount('records', payments.length)}
        </span>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="font-mono text-xs font-bold text-[#526A5B] uppercase">
              {vt('m115a2cc92c10')}
            </TableHead>
            <TableHead className="font-mono text-xs font-bold text-[#526A5B] uppercase">
              {vt('m1aa20cbd5a39')}
            </TableHead>
            <TableHead className="font-mono text-xs font-bold text-[#526A5B] uppercase">
              {vt('m0d601e450f3e')}
            </TableHead>
            <TableHead className="font-mono text-xs font-bold text-[#526A5B] uppercase">
              {vt('m920e413c7d41')}
            </TableHead>
            <TableHead className="text-right font-mono text-xs font-bold text-[#526A5B] uppercase">
              {vt('m71bf90935fc2')}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {payments.map((p) => {
            const isSuccess = p.status === 'simulated_success';
            const isFailed = p.status === 'simulated_failed';
            const isPending = p.status === 'simulated_pending';

            return (
              <TableRow
                key={p.id}
                className="font-mono text-xs transition-colors hover:bg-[#F0F5F2]/60"
              >
                <TableCell className="text-[#475D50]">
                  {new Date(p.paidAt).toLocaleString(workflowLocale, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </TableCell>

                <TableCell>
                  <div className="space-y-0.5">
                    <span className="block font-bold text-[#112218]">
                      ₹{p.amount.toLocaleString(workflowLocale)}
                    </span>
                    <span className="text-[10px] text-[#526A5B]">
                      {p.billingPeriodDays} {vt('m393ac9855079')}
                    </span>
                  </div>
                </TableCell>

                <TableCell>
                  <span className="font-bold text-[#104426] uppercase">
                    {p.method}
                  </span>
                </TableCell>

                <TableCell>
                  <Badge
                    variant={
                      isSuccess
                        ? 'outline'
                        : isFailed
                          ? 'destructive'
                          : 'secondary'
                    }
                    className="text-[10px] font-bold uppercase"
                  >
                    {isSuccess ? (
                      <span className="flex items-center gap-1 text-[#15803D]">
                        <CheckCircle2 className="h-3 w-3" />{' '}
                        {vt('mc88a0b907419')}
                      </span>
                    ) : isFailed ? (
                      <span className="flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" />{' '}
                        {vt('m031a8f0f659d')}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[#D97706]">
                        <Clock className="h-3 w-3" /> {vt('m331551b0de41')}
                      </span>
                    )}
                  </Badge>
                </TableCell>

                <TableCell className="text-right">
                  <div className="space-y-0.5">
                    <span className="block font-bold text-[#112218]">
                      {p.transactionReference}
                    </span>
                    <span className="text-[9px] text-[#526A5B] uppercase">
                      {p.disclaimer}
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
