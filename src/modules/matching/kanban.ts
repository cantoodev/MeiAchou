export type KanbanColumnKey = "novas" | "analisando" | "enviadas" | "resultado";

export interface KanbanMatchLike {
  matchId: string;
  status: string;
}

export interface OwnedCompanySummary {
  id: string;
  cnpj: string;
  razaoSocial: string;
  municipio: string;
  uf: string;
  porte: string;
}

/**
 * Resolve a empresa ativa garantindo isolamento multi-tenant:
 * se o query param `?empresa=` não pertencer ao usuário autenticado,
 * faz fallback seguro para a primeira empresa própria.
 */
export function resolveActiveCompany(
  ownedCompanies: OwnedCompanySummary[],
  requestedCompanyId?: string | null,
): OwnedCompanySummary | null {
  if (ownedCompanies.length === 0) return null;
  if (requestedCompanyId) {
    const matched = ownedCompanies.find((c) => c.id === requestedCompanyId);
    if (matched) return matched;
  }
  return ownedCompanies[0] ?? null;
}

/**
 * Agrupa matches nas 4 colunas do Pipeline Kanban, omitindo itens ignorados
 * para manter o funil operacional limpo.
 */
export function groupMatchesForKanban<T extends KanbanMatchLike>(
  items: T[],
): Record<KanbanColumnKey, T[]> {
  const columns: Record<KanbanColumnKey, T[]> = {
    novas: [],
    analisando: [],
    enviadas: [],
    resultado: [],
  };

  for (const item of items) {
    if (item.status === "ignored") continue;
    if (item.status === "interested") {
      columns.analisando.push(item);
    } else if (item.status === "submitted") {
      columns.enviadas.push(item);
    } else if (item.status === "won" || item.status === "lost") {
      columns.resultado.push(item);
    } else {
      columns.novas.push(item);
    }
  }

  return columns;
}
