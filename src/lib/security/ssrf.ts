import "server-only";

export const ALLOWED_EXTERNAL_HOSTS = [
  "brasilapi.com.br",
  "minhareceita.org",
  "pncp.gov.br",
  "servicodados.ibge.gov.br",
  "api.resend.com",
  "graph.facebook.com",
  "api.portaldatransparencia.gov.br",
  "generativelanguage.googleapis.com",
] as const;

export type AllowedExternalHost = (typeof ALLOWED_EXTERNAL_HOSTS)[number];

const IPV4_REGEX = /^\d{1,3}(\.\d{1,3}){3}$/;

export class SsrfBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SsrfBlockedError";
  }
}

export function assertAllowedExternalUrl(
  rawUrl: string,
  allowedHosts: readonly string[] = ALLOWED_EXTERNAL_HOSTS,
): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new SsrfBlockedError("URL externa inválida.");
  }

  if (parsed.protocol !== "https:") {
    throw new SsrfBlockedError("Apenas HTTPS é permitido em integrações externas.");
  }

  if (parsed.username || parsed.password) {
    throw new SsrfBlockedError("Credenciais embutidas na URL não são permitidas.");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    IPV4_REGEX.test(host) ||
    host.includes(":")
  ) {
    throw new SsrfBlockedError("Destinos locais ou IPs literais são bloqueados.");
  }

  const isAllowed = allowedHosts.some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`),
  );
  if (!isAllowed) {
    throw new SsrfBlockedError(`Host externo não autorizado: ${host}`);
  }

  return parsed;
}

export interface SafeFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  headers?: Record<string, string>;
  allowedHosts?: readonly string[];
}

export async function safeExternalFetchJson<T = unknown>(
  rawUrl: string,
  options: SafeFetchOptions = {},
): Promise<{ status: number; ok: boolean; data: T | null }> {
  const {
    timeoutMs = 4500,
    maxBytes = 1_048_576,
    headers = {},
    allowedHosts = ALLOWED_EXTERNAL_HOSTS,
  } = options;

  const validatedUrl = assertAllowedExternalUrl(rawUrl, allowedHosts);

  const response = await fetch(validatedUrl.toString(), {
    method: "GET",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Accept: "application/json",
      "User-Agent": "MeiAchou-Server/0.1",
      ...headers,
    },
  });

  const contentLength = response.headers.get("content-length");
  if (contentLength && Number(contentLength) > maxBytes) {
    throw new Error("Resposta externa excedeu o limite máximo permitido.");
  }

  if (!response.ok) {
    return { status: response.status, ok: false, data: null };
  }

  const reader = response.body?.getReader();
  if (!reader) {
    return { status: response.status, ok: true, data: null };
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;

    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      throw new Error("Resposta externa excedeu o limite de tamanho em streaming.");
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const text = new TextDecoder("utf-8").decode(merged);
  const parsed = JSON.parse(text) as T;
  return { status: response.status, ok: true, data: parsed };
}
