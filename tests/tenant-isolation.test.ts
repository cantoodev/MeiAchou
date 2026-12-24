import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  assertCompanyOwnership,
  assertSameOrigin,
  SecurityHttpError,
} from "@/lib/security/auth-guard";
import { assertAllowedExternalUrl, SsrfBlockedError } from "@/lib/security/ssrf";

describe("Isolamento multi-tenant (IDOR / BOLA) e proteção CSRF/SSRF", () => {
  const companyA = "11111111-1111-4111-8111-111111111111";
  const companyB = "22222222-2222-4222-8222-222222222222";

  it("permite acesso quando o usuário pertence à empresa solicitada", () => {
    expect(() => assertCompanyOwnership("user-a", companyA, [companyA])).not.toThrow();
  });

  it("bloqueia acesso cruzado (IDOR) quando usuário A tenta acessar empresa B", () => {
    try {
      assertCompanyOwnership("user-a", companyB, [companyA]);
      expect.fail("Deveria lançar SecurityHttpError 403");
    } catch (error) {
      expect(error).toBeInstanceOf(SecurityHttpError);
      expect((error as SecurityHttpError).status).toBe(403);
    }
  });

  it("bloqueia usuário sem nenhuma empresa vinculada", () => {
    expect(() => assertCompanyOwnership("user-sem-empresa", companyA, [])).toThrow(
      SecurityHttpError,
    );
  });

  it("bloqueia requisição mutável cross-origin (CSRF)", () => {
    const forgedReq = new Request("https://meiachou.com.br/api/app/matches/outcome", {
      method: "POST",
      headers: {
        origin: "https://site-malicioso.example",
        host: "meiachou.com.br",
      },
    });

    expect(() => assertSameOrigin(forgedReq)).toThrow(SecurityHttpError);
  });

  it("permite requisição mutável same-origin", () => {
    const legitReq = new Request("https://meiachou.com.br/api/app/matches/outcome", {
      method: "POST",
      headers: {
        origin: "https://meiachou.com.br",
        host: "meiachou.com.br",
      },
    });

    expect(() => assertSameOrigin(legitReq)).not.toThrow();
  });

  it("bloqueia destinos internos, IPs de metadata e hosts fora da allowlist (SSRF)", () => {
    const blockedUrls = [
      "http://pncp.gov.br/api/consulta/v1/contratacoes/proposta",
      "https://localhost/admin",
      "https://127.0.0.1/secret",
      "https://169.254.169.254/latest/meta-data/",
      "https://user:pass@pncp.gov.br/api",
      "https://evil-proxy.example/pncp",
    ];

    for (const url of blockedUrls) {
      expect(() => assertAllowedExternalUrl(url)).toThrow(SsrfBlockedError);
    }

    expect(() =>
      assertAllowedExternalUrl(
        "https://pncp.gov.br/api/pncp/v1/orgaos/18715383000140/compras/2026/1/itens",
      ),
    ).not.toThrow();
  });
});
