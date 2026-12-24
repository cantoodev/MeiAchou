import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/security/session";
import { toSafeErrorResponse } from "@/lib/security/auth-guard";
import { getOpportunityDetailsForCompany } from "@/modules/ingestao-pncp/details-service";

const paramsSchema = z.object({
  matchId: z.string().uuid(),
  companyId: z.string().uuid(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ matchId: string }> },
) {
  try {
    const user = await requireAuthenticatedUser();
    const { matchId } = await context.params;
    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get("companyId") ?? "";

    const parsed = paramsSchema.safeParse({ matchId, companyId });
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parâmetros inválidos.", code: "INVALID_PARAMS" },
        { status: 400 },
      );
    }

    const details = await getOpportunityDetailsForCompany({
      userId: user.id,
      companyId: parsed.data.companyId,
      matchId: parsed.data.matchId,
    });

    return NextResponse.json(details, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
