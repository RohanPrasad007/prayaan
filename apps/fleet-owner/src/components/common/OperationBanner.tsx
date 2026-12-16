'use client';
import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { OperationFeedback } from '@/services/operationFeedback';
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

export interface OperationBannerProps {
  feedback:
    | OperationFeedback
    | {
        success: boolean;
        message: string;
        error?: string;
        fieldErrors?: Record<string, string>;
      }
    | null;
  onDismiss?: () => void;
  className?: string;
  testId?: string;
}

/**
 * Reusable Operation Feedback Banner (PRD 0.17)
 *
 * Renders consistent operation feedback matching VT Variant G styling:
 * - Success: sage border & chip-success background (#E3F2E7) with checkmark.
 * - Error: red-interlock border & alert-red background (#FBE3E1) with crossmark.
 * - Field error breakdown.
 * - Accessible ARIA attributes (`role="alert"` for errors, `role="status"` for success).
 */
export const OperationBanner: React.FC<OperationBannerProps> = ({
  feedback,
  onDismiss,
  className,
  testId = 'operation-feedback-banner',
}) => {
  const workflowText = useWorkflowPresentation();
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  if (!feedback) return null;

  const isSuccess = feedback.success;

  return (
    <div
      role={isSuccess ? 'status' : 'alert'}
      data-testid={testId}
      className={twMerge(
        clsx(
          'relative flex w-full items-start gap-3 rounded-card px-4 py-3 shadow-sm transition-all duration-150',
          isSuccess
            ? 'border border-sage/30 bg-chip-success-bg text-chip-success-text'
            : 'border border-red-interlock/40 bg-alert-red text-chip-error-text',
          className,
        ),
      )}
    >
      {/* Icon Pill */}
      <div
        className={clsx(
          'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] leading-none font-bold',
          isSuccess
            ? 'border-sage/40 bg-white text-sage'
            : 'border-red-interlock/40 bg-white text-red-interlock',
        )}
      >
        {isSuccess ? '✓' : '✕'}
      </div>

      {/* Content */}
      <div className="flex-1 font-archivo text-[13px] leading-snug">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10.5px] font-bold tracking-[0.08em] uppercase">
            {isSuccess ? vt('m9db5cd52df24') : vt('m6663570bafa8')}
          </span>
        </div>
        <p className="m-0 mt-1 font-medium text-ink">
          {isSuccess
            ? workflowText(feedback.message || feedback.error || '')
            : workflowError({
                message: feedback.message || feedback.error || '',
                code:
                  'backendCode' in feedback
                    ? feedback.backendCode || feedback.code
                    : undefined,
              })}
        </p>

        {/* Optional field errors list */}
        {feedback.fieldErrors &&
          Object.keys(feedback.fieldErrors).length > 0 && (
            <ul className="m-0 mt-2 list-none space-y-0.5 p-0 font-mono text-[11.5px] text-ink">
              {Object.entries(feedback.fieldErrors).map(([field, err]) => (
                <li key={field} className="flex items-center gap-1.5">
                  <span className="font-bold text-red-interlock">›</span>
                  <span className="font-bold tracking-wider uppercase">
                    {field}:
                  </span>
                  <span>{workflowError(err)}</span>
                </li>
              ))}
            </ul>
          )}
      </div>

      {/* Dismiss Button */}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={vt('me8722f00fcd5')}
          className="shrink-0 cursor-pointer rounded p-1 font-mono text-xs leading-none font-bold text-ink-muted transition-colors hover:bg-black/10 hover:text-ink"
        >
          ✕
        </button>
      )}
    </div>
  );
};
