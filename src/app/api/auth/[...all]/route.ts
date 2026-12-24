import { toNextJsHandler } from "better-auth/next-js";
import { NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/env";

async function handleAuth(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Autenticação indisponível até configurar DATABASE_URL." },
      { status: 503 },
    );
  }
  const handler = toNextJsHandler(getAuth());
  return request.method === "POST"
    ? handler.POST(request)
    : handler.GET(request);
}

export async function GET(request: Request) {
  return handleAuth(request);
}

export async function POST(request: Request) {
  return handleAuth(request);
}
