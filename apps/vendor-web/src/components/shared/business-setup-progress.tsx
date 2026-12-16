'use client';
import { Check, MapPin, Building2 } from 'lucide-react';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

export function BusinessSetupProgress({
  step,
}: {
  step: 'business' | 'locations';
}) {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  return (
    <ol
      aria-label={vt('m269e6341e4e1')}
      className="grid grid-cols-3 gap-2 text-xs sm:text-sm"
    >
      {[
        { label: 'Email verified', icon: Check, done: true, current: false },
        {
          label: 'Business details',
          icon: step === 'locations' ? Check : Building2,
          done: step === 'locations',
          current: step === 'business',
        },
        {
          label: 'Locations',
          icon: MapPin,
          done: false,
          current: step === 'locations',
        },
      ].map(({ label, icon: Icon, done, current }) => (
        <li
          key={label}
          aria-current={current ? 'step' : undefined}
          className={`flex items-center gap-2 rounded-xl border px-3 py-3 ${current ? 'border-primary/30 bg-accent font-semibold text-primary' : 'border-border bg-card text-muted-foreground'}`}
        >
          <Icon
            aria-hidden="true"
            className={`h-4 w-4 shrink-0 ${done ? 'text-primary' : ''}`}
          />
          <span>{workflowText(label)}</span>
        </li>
      ))}
    </ol>
  );
}
