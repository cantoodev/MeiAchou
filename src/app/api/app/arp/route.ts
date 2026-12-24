import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser, requireCompanyMember } from "@/lib/security/session";
import { toSafeErrorResponse } from "@/lib/security/auth-guard";
import { safeExternalFetchJson } from "@/lib/security/ssrf";
import {
  filterArpItems,
  normalizePncpArpItem,
  type ArpItemView,
} from "@/modules/arp/parser";

const querySchema = z.object({
  companyId: z.string().uuid(),
  q: z.string().max(120).optional().default(""),
  days: z.coerce.number().int().min(7).max(90).default(30),
  onlyActive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v !== "false"),
});

const pncpArpResponseSchema = z.object({
  data: z.array(z.unknown()).default([]),
  totalRegistros: z.number().int().nonnegative().optional().default(0),
});

function formatYyyymmdd(date: Date): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${yyyy}${mm}${dd}`;
}

export async function GET(request: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const { searchParams } = new URL(request.url);

    const parsed = querySchema.safeParse({
      companyId: searchParams.get("companyId"),
      q: searchParams.get("q") ?? "",
      days: searchParams.get("days") ?? 30,
      onlyActive: searchParams.get("onlyActive") ?? "true",
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parâmetros inválidos para consulta de Atas ARP.", code: "INVALID_QUERY" },
        { status: 400 },
      );
    }

    const { companyId, q, days, onlyActive } = parsed.data;
    await requireCompanyMember(user.id, companyId);

    const now = new Date();
    const start = new Date(now.getTime() - days * 86_400_000);
    const dataInicial = formatYyyymmdd(start);
    const dataFinal = formatYyyymmdd(now);

    const url = `https://pncp.gov.br/api/consulta/v1/atas?dataInicial=${dataInicial}&dataFinal=${dataFinal}&pagina=1&tamanhoPagina=50`;

    let warning: string | null = null;
    let totalFetched = 0;
    let items: ArpItemView[] = [];

    try {
      const res = await safeExternalFetchJson<unknown>(url, {
        timeoutMs: 8000,
        maxBytes: 2_097_152,
      });

      if (!res.ok || !res.data) {
        warning =
          "A API pública de Atas (ARP) do PNCP não respondeu agora. Tente novamente em instantes ou consulte diretamente no portal oficial.";
      } else {
        const parsedPage = pncpArpResponseSchema.safeParse(res.data);
        if (parsedPage.success) {
          totalFetched = parsedPage.data.totalRegistros;
          const normalized = parsedPage.data.data
            .map((raw) => normalizePncpArpItem(raw, now))
            .filter((item): item is ArpItemView => item !== null);
          items = filterArpItems(normalized, { query: q, onlyActive });
        }
      }
    } catch {
      warning =
        "Tempo limite excedido ao consultar as Atas (ARP) no PNCP. Você pode tentar novamente ou reduzir a janela de dias.";
    }

    return NextResponse.json(
      {
        items,
        totalFetched,
        period: { dataInicial, dataFinal, days },
        warning,
      },
      { status: 200 },
    );
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
