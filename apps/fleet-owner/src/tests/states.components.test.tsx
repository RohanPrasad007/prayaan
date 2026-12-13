import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  LoadingState,
  EmptyState,
  ErrorState,
  ConfirmationState,
  AccessDeniedState,
  RetryState,
  SuccessState,
} from '@/components';

describe('PRD 0.9 Common Page States', () => {
  describe('LoadingState', () => {
    it('renders with default loading title and skeleton bars', () => {
      const { container } = render(<LoadingState />);
      expect(screen.getByText('Loading')).toBeInTheDocument();
      const skeletons = container.querySelectorAll('.animate-pulse');
      expect(skeletons.length).toBe(3);
    });

    it('renders custom message and skeleton line count', () => {
      const { container } = render(
        <LoadingState title="Fetching fleet" message="Please wait" skeletonLines={4} />
      );
      expect(screen.getByText('Fetching fleet')).toBeInTheDocument();
      expect(screen.getByText('Please wait')).toBeInTheDocument();
      const skeletons = container.querySelectorAll('.animate-pulse');
      expect(skeletons.length).toBe(4);
    });
  });

  describe('EmptyState', () => {
    it('renders neutral empty card with badge and is not styled as an error', () => {
      render(
        <EmptyState
          title="No requests yet"
          description="New transport requests appear here."
          badgeText="EMPTY"
        />
      );
      expect(screen.getByText('No requests yet')).toBeInTheDocument();
      expect(screen.getByText('New transport requests appear here.')).toBeInTheDocument();
      expect(screen.getByText(/empty/i)).toBeInTheDocument();
      // Ensure empty state does not use alert/error styling
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('triggers action callback when action button is clicked', () => {
      const handleAction = vi.fn();
      render(
        <EmptyState
          title="No data"
          actionLabel="Add Item"
          onAction={handleAction}
        />
      );
      const btn = screen.getByRole('button', { name: /add item/i });
      fireEvent.click(btn);
      expect(handleAction).toHaveBeenCalledTimes(1);
    });
  });

  describe('ErrorState', () => {
    it('renders error alert with role="alert" and failed styling', () => {
      render(<ErrorState title="Could not save. Your entries are kept." />);
      const alert = screen.getByRole('alert');
      expect(alert).toBeInTheDocument();
      expect(alert).toHaveTextContent(/could not save/i);
      expect(screen.getByText('✕')).toBeInTheDocument();
    });

    it('invokes onRetry when retry button is pressed', () => {
      const handleRetry = vi.fn();
      render(
        <ErrorState
          title="Network timeout"
          retryLabel="Retry"
          onRetry={handleRetry}
        />
      );
      const retryBtn = screen.getByRole('button', { name: /retry/i });
      fireEvent.click(retryBtn);
      expect(handleRetry).toHaveBeenCalledTimes(1);
    });
  });

  describe('RetryState', () => {
    it('renders error message with retry and optional cancel button', () => {
      const handleRetry = vi.fn();
      const handleCancel = vi.fn();
      render(
        <RetryState
          title="Connection interrupted"
          description="Click retry to attempt reconnection."
          onRetry={handleRetry}
          cancelLabel="Cancel"
          onCancel={handleCancel}
        />
      );
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText('Connection interrupted')).toBeInTheDocument();

      const retryBtn = screen.getByRole('button', { name: /retry/i });
      fireEvent.click(retryBtn);
      expect(handleRetry).toHaveBeenCalledTimes(1);

      const cancelBtn = screen.getByRole('button', { name: /cancel/i });
      fireEvent.click(cancelBtn);
      expect(handleCancel).toHaveBeenCalledTimes(1);
    });
  });

  describe('ConfirmationState', () => {
    it('renders confirmation dialog card with keep and reject buttons', () => {
      const handleConfirm = vi.fn();
      const handleCancel = vi.fn();
      render(
        <ConfirmationState
          title="Reject TR-0142?"
          description="The request will be declined. Reason is optional."
          cancelLabel="KEEP"
          confirmLabel="REJECT REQUEST"
          onCancel={handleCancel}
          onConfirm={handleConfirm}
        />
      );

      expect(screen.getByText('Reject TR-0142?')).toBeInTheDocument();
      expect(
        screen.getByText('The request will be declined. Reason is optional.')
      ).toBeInTheDocument();

      const keepBtn = screen.getByRole('button', { name: /keep/i });
      fireEvent.click(keepBtn);
      expect(handleCancel).toHaveBeenCalledTimes(1);

      const rejectBtn = screen.getByRole('button', { name: /reject request/i });
      fireEvent.click(rejectBtn);
      expect(handleConfirm).toHaveBeenCalledTimes(1);
    });
  });

  describe('AccessDeniedState', () => {
    it('renders access denied message with DENIED badge and optional action', () => {
      const handleAction = vi.fn();
      render(
        <AccessDeniedState
          title="Access denied"
          description="This page is not available for your workspace."
          badgeText="DENIED"
          actionLabel="Upgrade Plan"
          onAction={handleAction}
        />
      );

      expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
      expect(
        screen.getByText('This page is not available for your workspace.')
      ).toBeInTheDocument();
      expect(screen.getByText('DENIED')).toBeInTheDocument();

      const btn = screen.getByRole('button', { name: /upgrade plan/i });
      fireEvent.click(btn);
      expect(handleAction).toHaveBeenCalledTimes(1);
    });
  });

  describe('SuccessState', () => {
    it('renders server confirmed success state with green sage border', () => {
      render(
        <SuccessState
          title="Assignment confirmed by server"
          description="Shown only after backend success."
        />
      );

      expect(screen.getByText(/assignment confirmed by server/i)).toBeInTheDocument();
      expect(screen.getByText(/shown only after backend success/i)).toBeInTheDocument();
      expect(screen.getByText('✓')).toHaveClass('text-sage');
    });
  });
});
