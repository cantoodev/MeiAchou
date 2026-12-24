import crypto from "node:crypto";

/**
 * Valida assinatura HMAC-SHA256 do webhook da Meta (`X-Hub-Signature-256`)
 * diretamente sobre o corpo bruto recebido, usando comparação em tempo constante.
 */
export function verifyMetaWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string,
): boolean {
  if (!signatureHeader || !appSecret || !signatureHeader.startsWith("sha256=")) {
    return false;
  }

  const receivedHex = signatureHeader.slice("sha256=".length).trim();
  if (!/^[a-f0-9]{64}$/i.test(receivedHex)) {
    return false;
  }

  const expectedHex = crypto
    .createHmac("sha256", appSecret)
    .update(rawBody, "utf8")
    .digest("hex");

  const receivedBuf = Buffer.from(receivedHex.toLowerCase(), "utf8");
  const expectedBuf = Buffer.from(expectedHex.toLowerCase(), "utf8");

  return (
    receivedBuf.length === expectedBuf.length &&
    crypto.timingSafeEqual(receivedBuf, expectedBuf)
  );
}

export function verifyMetaChallengeToken(
  providedToken: string | null,
  expectedToken: string | undefined,
): boolean {
  if (!providedToken || !expectedToken) return false;
  const a = Buffer.from(providedToken, "utf8");
  const b = Buffer.from(expectedToken, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const OPT_OUT_KEYWORDS = new Set([
  "parar",
  "pare",
  "sair",
  "cancelar",
  "descadastrar",
  "stop",
]);

export function isOptOutMessage(text: string): boolean {
  const normalized = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
  return OPT_OUT_KEYWORDS.has(normalized);
}

/**
 * Garante envio de resumo apenas em dias úteis (segunda a sexta).
 */
export function isBusinessDay(date: Date = new Date()): boolean {
  const day = date.getUTCDay();
  return day >= 1 && day <= 5;
}
