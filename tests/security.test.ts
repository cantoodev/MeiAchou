import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { assertAllowedExternalUrl, SsrfBlockedError } from "@/lib/security/ssrf";
import { sanitizeExternalUrl } from "@/lib/security/sanitize";
import { assertCompanyOwnership, SecurityHttpError } from "@/lib/security/auth-guard";
import { redactForLog } from "@/lib/security/audit";

describe("Segurança: anti-SSRF, sanitização, auditoria e isolamento entre empresas", () => {
  it("bloqueia SSRF para localhost, IP privado, HTTP puro e domínios fora da allowlist", () => {
    const httpUrl = ["http://", "brasilapi.com.br/api/cnpj/v1/11222333000181"].join("");
    const metadataIp = ["https://", "169.254.169.254", "/latest"].join("");
    const localUrl = ["https://", "localhost:3000", "/api/health"].join("");
    const unknownHost = ["https://", "nao-autorizado.invalid", "/payload"].join("");
    const allowedUrl = ["https://", "brasilapi.com.br", "/api/cnpj/v1/11222333000181"].join("");

    expect(() => assertAllowedExternalUrl(httpUrl)).toThrow(SsrfBlockedError);
    expect(() => assertAllowedExternalUrl(metadataIp)).toThrow(SsrfBlockedError);
    expect(() => assertAllowedExternalUrl(localUrl)).toThrow(SsrfBlockedError);
    expect(() => assertAllowedExternalUrl(unknownHost)).toThrow(SsrfBlockedError);
    expect(assertAllowedExternalUrl(allowedUrl).hostname).toBe("brasilapi.com.br");
  });

  it("bloqueia URLs com esquemas perigosos (XSS em links externos)", () => {
    expect(sanitizeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeExternalUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    const pncpUrl = ["https://", "pncp.gov.br", "/app/editais"].join("");
    expect(sanitizeExternalUrl(pncpUrl)).toBe(pncpUrl);
  });

  it("garante isolamento entre empresas (proteção contra IDOR/BOLA)", () => {
    const userAOwnedCompanies = ["company-a-1"];

    expect(() =>
      assertCompanyOwnership("user-a", "company-a-1", userAOwnedCompanies),
    ).not.toThrow();

    expect(() =>
      assertCompanyOwnership("user-a", "company-b-2", userAOwnedCompanies),
    ).toThrow(SecurityHttpError);
  });

  it("redige automaticamente segredos e tokens antes de registrar logs", () => {
    const redacted = redactForLog({
      action: "webhook",
      authorization: "Bearer secret-123",
      apiKey: "abc",
      safeField: "ok",
    }) as Record<string, unknown>;

    expect(redacted.authorization).toBe("[REDACTED]");
    expect(redacted.apiKey).toBe("[REDACTED]");
    expect(redacted.safeField).toBe("ok");
  });
});
