'use client';
import { cn } from '@vt/ui/lib/utils';
import { Loader2Icon } from 'lucide-react';
import { useWorkflowMessages } from '@vt/ui/lib/workflow-messages';

function Spinner({ className, ...props }: React.ComponentProps<'svg'>) {
  const vt = useWorkflowMessages();

  return (
    <Loader2Icon
      role="status"
      aria-label={vt('mdc380888c4e2')}
      className={cn('size-4 animate-spin', className)}
      {...props}
    />
  );
}

export { Spinner };
