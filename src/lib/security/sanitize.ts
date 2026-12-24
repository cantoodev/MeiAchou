const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/g;

/**
 * Remove caracteres de controle e limita tamanho de textos vindos de APIs externas (PNCP/CNPJ).
 */
export function sanitizePlainText(
  value: string | null | undefined,
  maxLength = 500,
): string {
  if (!value) return "";
  return value
    .replace(CONTROL_CHARS_REGEX, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

/**
 * Valida links externos (editais, portais oficiais) garantindo protocolo HTTPS
 * e bloqueando esquemas perigosos (javascript:, data:, vbscript:, file:).
 */
export function sanitizeExternalUrl(
  rawUrl: string | null | undefined,
  allowedHosts?: readonly string[],
): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;

    if (allowedHosts && allowedHosts.length > 0) {
      const host = parsed.hostname.toLowerCase();
      const matched = allowedHosts.some(
        (allowed) => host === allowed || host.endsWith(`.${allowed}`),
      );
      if (!matched) return null;
    }

    return parsed.toString();
  } catch {
    return null;
  }
}
