'use client';
import { useWorkflowPresentation } from '@/i18n/workflow-messages';
export function ActionHelp({
  id,
  reasons,
  ready,
}: {
  id: string;
  reasons: readonly string[];
  ready?: string;
}) {
  const workflowText = useWorkflowPresentation();
  const unique = [...new Set(reasons.filter(Boolean))];
  return (
    <div
      id={id}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="text-sm leading-relaxed break-words whitespace-normal"
    >
      {unique.length ? (
        <ul className="list-inside list-disc space-y-1">
          {unique.map((reason) => (
            <li key={reason}>{workflowText(reason)}</li>
          ))}
        </ul>
      ) : ready ? (
        <p>{workflowText(ready)}</p>
      ) : null}
    </div>
  );
}
