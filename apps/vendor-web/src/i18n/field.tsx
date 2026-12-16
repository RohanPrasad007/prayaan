'use client';
import type { ComponentProps } from 'react';
import { FieldError as SharedFieldError } from '@vt/ui/components/field';
import { useWorkflowError } from './workflow-messages';
export {
  Field,
  FieldLabel,
  FieldDescription,
  FieldGroup,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldContent,
  FieldTitle,
} from '@vt/ui/components/field';

/** Only validation presentation is copied; schemas, values and error objects stay original. */
export function FieldError({
  errors,
  children,
  ...props
}: ComponentProps<typeof SharedFieldError>) {
  const text = useWorkflowError();
  return (
    <SharedFieldError
      {...props}
      errors={errors?.map((error) =>
        error
          ? {
              ...error,
              message: error.message ? text(error.message) : error.message,
            }
          : error,
      )}
    >
      {typeof children === 'string' ? text(children) : children}
    </SharedFieldError>
  );
}
