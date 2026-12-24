import { NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { requireAuthenticatedUser } from "@/lib/security/session";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import {
  getProposalKitForMatch,
  saveProposalKitForCompany,
} from "@/modules/proposta/service";

const getQuerySchema = z.object({
  companyId: z.string().uuid(),
  matchId: z.string().uuid(),
});

export async function GET(request: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const { searchParams } = new URL(request.url);
    const parsed = getQuerySchema.safeParse({
      companyId: searchParams.get("companyId"),
      matchId: searchParams.get("matchId"),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parâmetros inválidos para carregar o kit de proposta.", code: "INVALID_QUERY" },
        { status: 400 },
      );
    }

    const data = await getProposalKitForMatch(
      user.id,
      parsed.data.companyId,
      parsed.data.matchId,
    );
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuthenticatedUser();
    const body = await request.json().catch(() => null);
    const result = await saveProposalKitForCompany(user.id, body);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Verifique os valores preenchidos na calculadora.", code: "INVALID_KIT" },
        { status: 400 },
      );
    }
    return toSafeErrorResponse(error);
  }
}
