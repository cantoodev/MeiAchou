import { describe, expect, it } from "vitest";
import {
  groupMatchesForKanban,
  resolveActiveCompany,
  type OwnedCompanySummary,
} from "@/modules/matching/kanban";

describe("Onda 1A: Multi-empresa (Assessorias) e Pipeline Kanban", () => {
  const companies: OwnedCompanySummary[] = [
    {
      id: "11111111-1111-4111-8111-111111111111",
      cnpj: "55428203000175",
      razaoSocial: "Empresa Alpha MEI",
      municipio: "Belo Horizonte",
      uf: "MG",
      porte: "MEI",
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      cnpj: "18715383000140",
      razaoSocial: "Empresa Beta ME",
      municipio: "Contagem",
      uf: "MG",
      porte: "ME",
    },
  ];

  it("seleciona a empresa solicitada quando pertence ao usuário", () => {
    const active = resolveActiveCompany(companies, companies[1]?.id);
    expect(active?.id).toBe("22222222-2222-4222-8222-222222222222");
  });

  it("ignora UUID de terceiros (anti-IDOR) e retorna fallback seguro para a primeira empresa própria", () => {
    const active = resolveActiveCompany(
      companies,
      "99999999-9999-4999-8999-999999999999",
    );
    expect(active?.id).toBe("11111111-1111-4111-8111-111111111111");
  });

  it("retorna null quando usuário ainda não possui empresas vinculadas", () => {
    expect(resolveActiveCompany([], "11111111-1111-4111-8111-111111111111")).toBeNull();
  });

  it("agrupa matches nas 4 colunas do Kanban e oculta itens ignorados", () => {
    const grouped = groupMatchesForKanban([
      { matchId: "m1", status: "new" },
      { matchId: "m2", status: "interested" },
      { matchId: "m3", status: "submitted" },
      { matchId: "m4", status: "won" },
      { matchId: "m5", status: "lost" },
      { matchId: "m6", status: "ignored" },
    ]);

    expect(grouped.novas).toHaveLength(1);
    expect(grouped.analisando).toHaveLength(1);
    expect(grouped.enviadas).toHaveLength(1);
    expect(grouped.resultado).toHaveLength(2);
  });
});
