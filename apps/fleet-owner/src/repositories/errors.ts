/**
 * Repository Error Classes
 * Provides structured error reporting for local repository CRUD operations.
 */

export class RepositoryError extends Error {
  public readonly entityName: string;
  public readonly operation: string;

  constructor(message: string, entityName: string, operation: string) {
    super(message);
    this.name = 'RepositoryError';
    this.entityName = entityName;
    this.operation = operation;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class RecordNotFoundException extends RepositoryError {
  public readonly recordId: string;

  constructor(entityName: string, recordId: string) {
    super(`Record "${recordId}" not found in ${entityName}`, entityName, 'getById');
    this.name = 'RecordNotFoundException';
    this.recordId = recordId;
  }
}

export { RecordNotFoundException as EntityNotFoundError };

export class ValidationError extends RepositoryError {
  public readonly fieldErrors: Record<string, string>;

  constructor(entityName: string, message: string, fieldErrors: Record<string, string> = {}) {
    super(message, entityName, 'validate');
    this.name = 'ValidationError';
    this.fieldErrors = fieldErrors;
  }
}

export class ConflictError extends RepositoryError {
  public readonly conflictReason: string;

  constructor(entityName: string, conflictReason: string) {
    super(`Conflict in ${entityName}: ${conflictReason}`, entityName, 'conflict');
    this.name = 'ConflictError';
    this.conflictReason = conflictReason;
  }
}

export class InvalidOperationError extends RepositoryError {
  constructor(entityName: string, operation: string, reason: string) {
    super(`Cannot perform operation "${operation}" on ${entityName}: ${reason}`, entityName, operation);
    this.name = 'InvalidOperationError';
  }
}

