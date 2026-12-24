import "server-only";
import { z } from "zod";
import { assertAllowedExternalUrl } from "@/lib/security/ssrf";

const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

interface GeminiApiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

/**
 * Chama o Gemini no servidor exigindo saída JSON estruturada e validada via Zod.
 * Retorna `null` de forma limpa quando GEMINI_API_KEY não está configurada ou
 * em caso de indisponibilidade, permitindo fallback determinístico transparente.
 */
export async function callStructuredGeminiJson<T>(params: {
  systemInstruction: string;
  userPrompt: string;
  schema: z.ZodType<T>;
  timeoutMs?: number;
}): Promise<T | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const validatedUrl = assertAllowedExternalUrl(GEMINI_ENDPOINT);

  try {
    const response = await fetch(validatedUrl.toString(), {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(params.timeoutMs ?? 12_000),
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: params.systemInstruction }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: params.userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.25,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) return null;

    const json = (await response.json()) as GeminiApiResponse;
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    const parsedJson = JSON.parse(rawText);
    const validated = params.schema.safeParse(parsedJson);
    return validated.success ? validated.data : null;
  } catch {
    return null;
  }
}
