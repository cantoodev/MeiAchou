import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { requireAuthenticatedUser } from "@/lib/security/session";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { listCompanyDocuments, upsertCompanyDocument } from "@/modules/documentos/service";

export async function GET(request: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const companyId = new URL(request.url).searchParams.get("companyId");
    if (!companyId) {
      return NextResponse.json(
        { error: "Empresa não informada.", code: "MISSING_COMPANY" },
        { status: 400 },
      );
    }

    const documents = await listCompanyDocuments(user.id, companyId);
    return NextResponse.json({ documents }, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuthenticatedUser();
    const body = await request.json().catch(() => null);
    const result = await upsertCompanyDocument(user.id, body);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Dados do documento inválidos.", code: "INVALID_DOCUMENT" },
        { status: 400 },
      );
    }
    return toSafeErrorResponse(error);
  }
}
