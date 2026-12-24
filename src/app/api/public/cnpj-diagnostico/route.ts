import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getOptionalDb, schema } from "@/db";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { isValidCnpj, maskCnpjForLog, stripCnpj } from "@/lib/security/cnpj";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { hashIdentifier, logSecurityEvent } from "@/lib/security/audit";
import { lookupCompanyByCnpj } from "@/modules/consulta-cnpj/service";
import { calculateReadinessDiagnosis } from "@/modules/consulta-cnpj/diagnostico";
import { evaluateOpportunityMatch } from "@/modules/matching/engine";
import { loadActiveCnaeRules } from "@/modules/matching/service";
import type { OpportunityNature } from "@/modules/ingestao-pncp/types";

const requestSchema = z.object({
  cnpj: z.string().min(14).max(20),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const ip = getClientIp(request.headers);
    const ipHash = hashIdentifier(ip);

    const ipLimit = await checkRateLimit({
      namespace: "cnpj_lookup_ip",
      identifier: ip,
      limit: 15,
      windowSeconds: 600,
    });

    if (!ipLimit.allowed) {
      logSecurityEvent({
        action: "cnpj.lookup_rate_limited",
        outcome: "deny",
        ipHash,
      });
      return NextResponse.json(
        {
          error: "Muitas consultas em sequência. Aguarde alguns minutos e tente novamente.",
          code: "RATE_LIMITED",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(
              Math.max(1, Math.ceil((ipLimit.resetAt.getTime() - Date.now()) / 1000)),
            ),
          },
        },
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = requestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Informe um CNPJ válido com 14 dígitos.", code: "INVALID_INPUT" },
        { status: 400 },
      );
    }

    const cnpjDigits = stripCnpj(parsed.data.cnpj);
    if (!isValidCnpj(cnpjDigits)) {
      return NextResponse.json(
        { error: "CNPJ inválido. Confira os dígitos informados.", code: "INVALID_CNPJ" },
        { status: 400 },
      );
    }

    const cnpjLimit = await checkRateLimit({
      namespace: "cnpj_lookup_doc",
      identifier: cnpjDigits,
      limit: 10,
      windowSeconds: 600,
    });

    if (!cnpjLimit.allowed) {
      return NextResponse.json(
        {
          error: "Este CNPJ foi consultado muitas vezes recentemente. Tente novamente em instantes.",
          code: "RATE_LIMITED",
        },
        { status: 429 },
      );
    }

    const company = await lookupCompanyByCnpj(cnpjDigits);
    if (!company) {
      logSecurityEvent({
        action: "cnpj.lookup_not_found",
        outcome: "allow",
        ipHash,
        metadata: { cnpj: maskCnpjForLog(cnpjDigits) },
      });
      return NextResponse.json(
        {
          error: "Não encontramos dados públicos para este CNPJ agora. Confira o número ou tente em instantes.",
          code: "CNPJ_NOT_FOUND",
        },
        { status: 404 },
      );
    }

    const diagnosis = calculateReadinessDiagnosis(company);

    // Prévia real contra oportunidades de MG já coletadas no Neon (sem inventar dados)
    let opportunitiesPreview: {
      totalEvaluatedMg: number;
      compatibleCount: number;
      valeCount: number;
      sample: Array<{
        municipio: string;
        uf: string;
        semaforo: "vale" | "avalie";
        score: number;
        objetoResumo: string;
        valorEstimado: number | null;
        dataEncerramento: string | null;
        primaryReason: string;
      }>;
    } = {
      totalEvaluatedMg: 0,
      compatibleCount: 0,
      valeCount: 0,
      sample: [],
    };

    const db = getOptionalDb();
    if (db && company.uf === "MG") {
      const [rules, mgOpportunities] = await Promise.all([
        loadActiveCnaeRules(),
        db
          .select()
          .from(schema.opportunities)
          .where(eq(schema.opportunities.uf, "MG"))
          .orderBy(desc(schema.opportunities.createdAt))
          .limit(300),
      ]);

      const compatible: Array<{
        municipio: string;
        uf: string;
        semaforo: "vale" | "avalie";
        score: number;
        objetoResumo: string;
        valorEstimado: number | null;
        dataEncerramento: string | null;
        primaryReason: string;
      }> = [];

      for (const opp of mgOpportunities) {
        const raw = (opp.rawEssential ?? {}) as { nature?: OpportunityNature };
        const evaluation = evaluateOpportunityMatch(
          {
            uf: company.uf,
            municipio: company.municipio,
            porte: company.porte,
            cnaeCodes: company.cnaes.map((c) => c.code),
            radiusKm: 100,
          },
          {
            numeroControlePncp: opp.numeroControlePncp,
            uf: opp.uf,
            municipio: opp.municipio,
            objeto: opp.objeto,
            nature: raw.nature,
            valorEstimado: opp.valorEstimado !== null ? Number(opp.valorEstimado) : null,
            dataEncerramento: opp.dataEncerramento,
            linkSistemaOrigem: opp.linkSistemaOrigem,
            exclusivoMeEpp: opp.exclusivoMeEpp,
          },
          rules,
        );

        if (evaluation.semaforo === "vale" || evaluation.semaforo === "avalie") {
          compatible.push({
            municipio: opp.municipio,
            uf: opp.uf,
            semaforo: evaluation.semaforo,
            score: evaluation.score,
            objetoResumo:
              opp.objeto.length > 140 ? `${opp.objeto.slice(0, 137)}...` : opp.objeto,
            valorEstimado: opp.valorEstimado !== null ? Number(opp.valorEstimado) : null,
            dataEncerramento: opp.dataEncerramento
              ? opp.dataEncerramento.toISOString()
              : null,
            primaryReason: evaluation.reasons[0] ?? "Compatível com o seu CNAE em MG.",
          });
        }
      }

      compatible.sort((a, b) => b.score - a.score);
      opportunitiesPreview = {
        totalEvaluatedMg: mgOpportunities.length,
        compatibleCount: compatible.length,
        valeCount: compatible.filter((c) => c.semaforo === "vale").length,
        sample: compatible.slice(0, 3),
      };
    }

    logSecurityEvent({
      action: "cnpj.lookup_success",
      outcome: "allow",
      ipHash,
      metadata: {
        cnpj: maskCnpjForLog(cnpjDigits),
        uf: company.uf,
        porte: company.porte,
        source: company.source,
        compatibleCount: opportunitiesPreview.compatibleCount,
      },
    });

    return NextResponse.json(
      {
        company: {
          cnpj: company.cnpj,
          razaoSocial: company.razaoSocial,
          nomeFantasia: company.nomeFantasia,
          municipio: company.municipio,
          uf: company.uf,
          porte: company.porte,
          situacaoCadastral: company.situacaoCadastral,
          cnaes: company.cnaes.slice(0, 8),
        },
        diagnosis,
        opportunitiesPreview,
      },
      { status: 200 },
    );
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
