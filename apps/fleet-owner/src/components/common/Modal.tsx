'use client';
import React, { useEffect } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  badge,
  children,
  footer,
  maxWidth = 'md',
  isLoading = false,
}) => {
  const vt = useWorkflowMessages();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, isLoading]);

  if (!isOpen) return null;

  const maxWidthClasses = {
    sm: 'max-w-[360px]',
    md: 'max-w-[440px]',
    lg: 'max-w-xl',
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#112218]/50 p-4 backdrop-blur-xs"
    >
      <div
        className={twMerge(
          clsx(
            'box-border flex w-full flex-col rounded-card border border-line bg-white p-6 shadow-[0_18px_40px_-8px_rgba(17,34,24,0.20)]',
            maxWidthClasses[maxWidth],
          ),
        )}
      >
        {/* Header */}
        <div className="mb-4 flex w-full items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <h3
              id="modal-dialog-title"
              className="m-0 font-archivo text-[18px] font-extrabold tracking-tight text-ink"
            >
              {title}
            </h3>
            {badge}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            aria-label={vt('mc8df66c5fe3f')}
            className="cursor-pointer rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink disabled:opacity-50"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="relative">
          {isLoading && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/80">
              <svg
                className="h-6 w-6 animate-spin text-rust"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v8H4z"
                />
              </svg>
            </div>
          )}
          <div className="text-sm text-ink">{children}</div>
        </div>

        {/* Optional Footer */}
        {footer && (
          <div className="mt-5 border-t border-line pt-4">{footer}</div>
        )}
      </div>
    </div>
  );
};
