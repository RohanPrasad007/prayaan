import { useState, useCallback } from 'react';
import { OperationFeedback, createErrorFeedback } from '@/services/operationFeedback';

export interface UseLocalOperationReturn<T> {
  loading: boolean;
  feedback: OperationFeedback<T> | null;
  execute: (
    operationPromise: () => Promise<OperationFeedback<T>>
  ) => Promise<OperationFeedback<T>>;
  clearFeedback: () => void;
  setFeedback: (feedback: OperationFeedback<T> | null) => void;
}

/**
 * React hook for managing local service operation feedback (PRD 0.17).
 *
 * Guarantees that:
 * 1. UI receives immediate loading and feedback updates.
 * 2. Unhandled promise rejections are converted into standard error feedback.
 * 3. Successful operations provide clean feedback banners.
 */
export function useLocalOperation<T = unknown>(): UseLocalOperationReturn<T> {
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<OperationFeedback<T> | null>(null);

  const clearFeedback = useCallback(() => {
    setFeedback(null);
  }, []);

  const execute = useCallback(
    async (
      operationPromise: () => Promise<OperationFeedback<T>>
    ): Promise<OperationFeedback<T>> => {
      setLoading(true);
      clearFeedback();
      try {
        const result = await operationPromise();
        setFeedback(result);
        return result;
      } catch (err: any) {
        const fallback = createErrorFeedback<T>(
          err?.message || 'Operation failed unexpectedly.',
          { code: 'UNKNOWN_ERROR' }
        );
        setFeedback(fallback);
        return fallback;
      } finally {
        setLoading(false);
      }
    },
    [clearFeedback]
  );

  return {
    loading,
    feedback,
    execute,
    clearFeedback,
    setFeedback,
  };
}

