/**
 * Native transport for the explicitly anonymous World Monitor public API.
 * No website identity, origin/referer impersonation, API keys, or session
 * cookies are supplied. The server remains authoritative for access and
 * rate limits. Private RPCs and ordinary browser requests are untouched.
 */
import { bootstrapTierKeyNames, PUBLIC_WEATHER_BOOTSTRAP_KEY } from '../../shared/bootstrap-tier-keys.js';
import { isPublicSharedRpcRequest } from '../shared/public-rpc-cache';

const API_ORIGIN = 'https://api.worldmonitor.app';
const LOCAL_ORIGIN = 'https://wm-local.invalid';
const publicKeys = new Set([...bootstrapTierKeyNames('on-demand'), PUBLIC_WEATHER_BOOTSTRAP_KEY]);

type NativeHttpResponse = {
  status: number;
  data: unknown;
  headers?: Record<string, string>;
  url?: string;
};
type NativeBridge = {
  nativePromise?: (plugin: string, method: string, options: Record<string, unknown>) => Promise<NativeHttpResponse>;
};

function isPublicBootstrap(url: URL): boolean {
  if (url.pathname !== '/api/bootstrap') return false;
  const p = url.searchParams;
  if (p.getAll('public').length !== 1 || p.get('public') !== '1') return false;
  if (p.getAll('tier').length === 1 && !p.has('keys') &&
    [...p.keys()].every(k => k === 'tier' || k === 'public')) {
    return p.get('tier') === 'fast' || p.get('tier') === 'slow';
  }
  return p.getAll('keys').length === 1 && !p.has('tier') &&
    [...p.keys()].every(k => k === 'keys' || k === 'public') &&
    publicKeys.has(p.get('keys') ?? '');
}

export function publicAndroidRequestUrl(input: RequestInfo | URL, init?: RequestInit): string | null {
  const request = typeof Request !== 'undefined' && input instanceof Request ? input : null;
  const method = (init?.method ?? request?.method ?? 'GET').toUpperCase();
  if (method !== 'GET' || (init?.credentials ?? request?.credentials) !== 'omit' || init?.body != null) return null;
  const headers = new Headers(init?.headers ?? request?.headers);
  // Only the ordinary anonymous request shape may enter the native adapter.
  for (const name of headers.keys()) {
    if (name !== 'accept' && name !== 'content-type') return null;
  }
  let url: URL;
  try {
    url = new URL(request ? request.url : String(input), LOCAL_ORIGIN);
  } catch { return null; }
  if (url.username || url.password || url.hash || url.searchParams.has('rpc')) return null;
  if (url.origin === LOCAL_ORIGIN) url = new URL(url.pathname + url.search, API_ORIGIN);
  if (url.origin !== API_ORIGIN) return null;
  return isPublicBootstrap(url) || isPublicSharedRpcRequest(url, method) ? url.href : null;
}

export function nativePublicResponse(result: NativeHttpResponse): Response {
  const status = Number(result.status);
  if (!Number.isInteger(status) || status < 200 || status > 599) throw new TypeError('Invalid public API response status');
  // The native transport may have decompressed the body. Don't copy transport
  // framing, Set-Cookie, or authentication headers into the synthetic Response.
  const headers = new Headers();
  for (const [name, value] of Object.entries(result.headers ?? {})) {
    const key = name.toLowerCase();
    if (key === 'content-type' || key === 'cache-control' || key === 'retry-after' ||
        key === 'date' || key === 'etag' || key === 'last-modified' ||
        key.startsWith('ratelimit') || key.startsWith('x-ratelimit')) {
      headers.set(name, String(value));
    }
  }
  if (!headers.has('content-type')) headers.set('content-type', 'application/json');
  const body = status === 204 || status === 205 || status === 304 ? null :
    typeof result.data === 'string' ? result.data : JSON.stringify(result.data ?? null);
  return new Response(body, { status, headers });
}

function withAbort<T>(promise: Promise<T>, signal?: AbortSignal | null): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
    signal.addEventListener('abort', abort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}

export function installAndroidPublicDataTransport(): void {
  if (typeof window === 'undefined' || location.origin !== LOCAL_ORIGIN) return;
  const cap = (window as unknown as { Capacitor?: NativeBridge }).Capacitor;
  if (typeof cap?.nativePromise !== 'function') return;
  const nativeGet = cap.nativePromise.bind(cap);
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = publicAndroidRequestUrl(input, init);
    if (!url) return originalFetch(input, init);
    const signal = init?.signal ?? (input instanceof Request ? input.signal : null);
    if (signal?.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError');
    // Do not forward browser cookies, Origin, Referer, or custom headers.
    // No redirects or alternate credentials on refusal.
    const result = await withAbort(nativeGet('CapacitorHttp', 'get', {
      url, headers: { Accept: 'application/json' },
      responseType: 'text', connectTimeout: 9000, readTimeout: 15000,
      disableRedirects: true,
    }), signal);
    const response = nativePublicResponse(result);
    if (!response.ok) console.warn('[android-public-data] public request returned', response.status, new URL(url).pathname);
    return response;
  };
}
