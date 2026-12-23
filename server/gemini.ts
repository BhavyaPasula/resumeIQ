import { GoogleGenAI } from "@google/genai";

export const DEFAULT_MODEL = "gemini-helium";

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim().length === 0) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets."
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return cachedClient;
}

export function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("GEMINI_API_KEY is not configured")) {
    return { status: 503, message: raw };
  }
  if (raw.includes("PERMISSION_DENIED") || raw.includes("API_KEY_INVALID") || raw.includes("403")) {
    return {
      status: 403,
      message: "Gemini API key was rejected. Please verify your key in Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message: "Gemini API rate or quota limit reached. Please wait a moment and try again.",
    };
  }
  return { status: 502, message: `Gemini API request failed: ${raw}` };
}

export async function callStructuredGemini<T>(opts: {
  systemInstruction: string;
  input:
    | string
    | Array<
        | { type: "text"; text: string }
        | { type: "document"; mime_type: string; data: string }
      >;
  schema: Record<string, unknown>;
  thinkingLevel?: "minimal" | "low" | "medium" | "high";
  seed?: number;
}): Promise<T> {
  const ai = getGeminiClient();

  const generationConfig: Record<string, unknown> = {};
  if (opts.thinkingLevel) {
    generationConfig.thinking_level = opts.thinkingLevel;
  }
  if (typeof opts.seed === "number") {
    generationConfig.seed = opts.seed;
  }

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: DEFAULT_MODEL,
        input: opts.input as never,
        system_instruction: opts.systemInstruction,
        generation_config: Object.keys(generationConfig).length > 0 ? generationConfig : undefined,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: opts.schema,
        },
        store: false,
      });

      const text = interaction.output_text?.trim();
      if (!text) {
        throw new Error("Empty response returned by Gemini.");
      }
      return JSON.parse(text) as T;
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("403") || msg.includes("API_KEY_INVALID") || msg.includes("PERMISSION_DENIED")) {
        throw err;
      }
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 600));
      }
    }
  }
  throw lastErr;
}
