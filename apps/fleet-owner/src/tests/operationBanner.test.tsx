import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { OperationBanner } from '@/components/common/OperationBanner';
import { createSuccessFeedback, createErrorFeedback } from '@/services/operationFeedback';

describe('PRD 0.17 — OperationBanner Component', () => {
  it('does not render when feedback is null', () => {
    const { container } = render(<OperationBanner feedback={null} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders success banner with checkmark and status role', () => {
    const feedback = createSuccessFeedback({ id: '1' }, 'Transport request TR-0142 accepted.');
    render(<OperationBanner feedback={feedback} />);

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText('OPERATION SUCCEEDED')).toBeInTheDocument();
    expect(screen.getByText('Transport request TR-0142 accepted.')).toBeInTheDocument();
    expect(screen.getByText('✓')).toBeInTheDocument();
  });

  it('renders error banner with alert role, message, and field errors', () => {
    const feedback = createErrorFeedback('Please fix the following validation errors.', {
      code: 'VALIDATION_ERROR',
      fieldErrors: {
        reason: 'A reason is required',
        driver: 'Driver must be verified',
      },
    });

    render(<OperationBanner feedback={feedback} />);

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('OPERATION FAILED')).toBeInTheDocument();
    expect(screen.getByText('Please fix the following validation errors.')).toBeInTheDocument();
    expect(screen.getByText('reason:')).toBeInTheDocument();
    expect(screen.getByText('A reason is required')).toBeInTheDocument();
    expect(screen.getByText('driver:')).toBeInTheDocument();
    expect(screen.getByText('Driver must be verified')).toBeInTheDocument();
    expect(screen.getByText('✕')).toBeInTheDocument();
  });

  it('calls onDismiss when close button is clicked', () => {
    const onDismiss = vi.fn();
    const feedback = createSuccessFeedback(null, 'Operation done');
    render(<OperationBanner feedback={feedback} onDismiss={onDismiss} />);

    const closeBtn = screen.getByLabelText('Dismiss message');
    fireEvent.click(closeBtn);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
