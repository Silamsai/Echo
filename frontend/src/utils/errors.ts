import { isAxiosError } from 'axios';
import type { ApiErrorBody } from '../types/models';

/** The server's `{ message }` from a failed request, or a fallback. */
export const apiMessage = (err: unknown, fallback: string): string => {
  if (isAxiosError<ApiErrorBody>(err)) return err.response?.data?.message || fallback;
  return fallback;
};

/** HTTP status of a failed request, if any. */
export const apiStatus = (err: unknown): number | undefined =>
  isAxiosError(err) ? err.response?.status : undefined;
