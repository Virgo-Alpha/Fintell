import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { isServiceError } from '@/services';

/**
 * Maps backend `field_errors` from a ServiceError onto React Hook Form fields.
 * Returns a top-level banner error message when appropriate.
 */
export function applyServiceFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  allowedFields: readonly (Path<T>)[],
): string {
  if (!isServiceError(error)) {
    return error instanceof Error
      ? error.message
      : 'An unexpected error occurred. Please try again.';
  }

  if (error.fieldErrors) {
    const allowedSet = new Set<string>(allowedFields as readonly string[]);
    for (const [field, messages] of Object.entries(error.fieldErrors)) {
      if (allowedSet.has(field) && Array.isArray(messages) && messages[0]) {
        setError(field as Path<T>, {
          type: 'server',
          message: messages[0],
        });
      }
    }
  }

  return error.message;
}
