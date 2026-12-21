/**
 * Domain errors carry a stable code so the IPC layer can return structured
 * failures to the renderer without leaking stack traces.
 */
export class AppError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'AppError';
    this.code = code;
  }
}

export const errorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'Unexpected error';
};

export const errorCode = (error: unknown): string => {
  if (error instanceof AppError) return error.code;
  return 'INTERNAL_ERROR';
};
