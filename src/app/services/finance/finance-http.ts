import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Service, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { KolssApiError } from '@core/api/generated/kolss-api.client';
import { environment } from '@env/environment';

export type FinQuery = Readonly<
  Record<string, string | number | boolean | readonly string[] | null | undefined>
>;

/**
 * Thin HTTP layer of the Finance portal (`/v1/finance/*`, API 2.49.0). The generated
 * `KolssApiClient` has no finance methods until the lead syncs it, so the finance services call
 * the API through this helper with the same base URL (the auth interceptor adds the token),
 * the same `KolssApiError` mapping and an `Idempotency-Key` on every write.
 * `changes` ticks after each successful write so open finance screens reload.
 */
@Service()
export class FinanceHttp {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl.replace(/\/$/, '');
  private readonly version = signal(0);

  /** Increments after each saved change; read it inside a `resource` params to refetch. */
  readonly changes = this.version.asReadonly();

  /** Marks finance data as changed (e.g. after a file upload done outside `send`). */
  touch(): void {
    this.version.update((v) => v + 1);
  }

  get<T>(path: string, query: FinQuery = {}): Promise<T> {
    return this.unwrap(
      firstValueFrom(this.http.get<T>(this.baseUrl + path, { params: toParams(query) })),
    );
  }

  getBlob(path: string, query: FinQuery = {}): Promise<Blob> {
    return this.unwrap(
      firstValueFrom(
        this.http.get(this.baseUrl + path, { params: toParams(query), responseType: 'blob' }),
      ),
    );
  }

  /** Write with a fresh (or the given) `Idempotency-Key`; bumps `changes` on success. */
  async send<T>(
    method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown,
    idempotencyKey: string = crypto.randomUUID(),
  ): Promise<T> {
    const headers = new HttpHeaders({ 'Idempotency-Key': idempotencyKey });
    const result = await this.unwrap(
      firstValueFrom(this.http.request<T>(method, this.baseUrl + path, { body, headers })),
    );
    this.touch();
    return result;
  }

  private async unwrap<T>(promise: Promise<T>): Promise<T> {
    try {
      return await promise;
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        const body = error.error as {
          message?: unknown;
          code?: unknown;
          requestId?: unknown;
          fieldErrors?: unknown;
        } | null;
        throw new KolssApiError(
          typeof body?.message === 'string' ? body.message : error.message,
          typeof body?.code === 'string' ? body.code : 'http_error',
          error.status,
          typeof body?.requestId === 'string' ? body.requestId : undefined,
          { cause: error },
          body?.fieldErrors && typeof body.fieldErrors === 'object'
            ? (body.fieldErrors as Record<string, string>)
            : {},
        );
      }
      throw error;
    }
  }
}

/** Arrays go as repeated keys (`type=expense&type=income`), as the contract's `type[]`. */
function toParams(query: FinQuery): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query)) {
    if (value == null || value === '') continue;
    if (Array.isArray(value)) {
      for (const item of value as readonly string[]) params = params.append(key, item);
      continue;
    }
    params = params.set(key, String(value));
  }
  return params;
}
