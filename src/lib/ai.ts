import fs from "node:fs";
import path from "node:path";

const GEMINI_BASE = "https://generativelanguage.googleapis.com";
const GEMINI_MODEL = "gemini-3.5-flash-lite";
// Kiçik videolar sorğunun içində, böyüklər Gemini Files API ilə göndərilir (2 GB-a qədər)
const INLINE_LIMIT_BYTES = 15 * 1024 * 1024;
const MAX_VIDEO_BYTES = 2 * 1024 * 1024 * 1024;
const FILE_READY_TIMEOUT_MS = 3 * 60 * 1000;

/** Mesajı təlimçiyə göstərmək üçündür. AI işləmədikdə uydurma təlimat yaradılmır. */
export class AiError extends Error {}

export interface GeneratedStep {
  timestampLabel: string;
  title: string;
  instruction: string;
  isUnclear: boolean;
  unclearNote: string | null;
  isSafetyHygiene: boolean;
}

export interface GeneratedQuiz {
  question: string;
  options: string[];
  correctIndex: number;
  isSafetyRelated: boolean;
}

export interface AiProcessingResult {
  provider: string;
  transcript: string;
  steps: GeneratedStep[];
  quiz: GeneratedQuiz[];
}

const SYSTEM_PROMPT = `Sən restoran və xidmət sektoru üçün kadr öyrətmə AI assistentisən.
Azərbaycan dilində verilmiş video/audio və ya mətn əsasında addım-addım təlimat və test sualları hazırla.

KRİTİK QAYDALAR:
1. HEÇ VAXT videoda/səsdə olmayan addımı uydurma.
2. Səs-küy səbəbindən aydın olmayan, kəsilən və ya qeyri-müəyyən hissələri "isUnclear": true kimi işarələ və "unclearNote" sahəsində izah et.
3. Gigiyena, qida təhlükəsizliyi, yanma/kəsilmə/elektrik, kimyəvi maddələr və allergenlərlə bağlı BÜTÜN addımları "isSafetyHygiene": true kimi işarələ.
4. Cavabı yalnız təmiz JSON formatında qaytar:
{
  "transcript": "...",
  "steps": [
    {
      "timestampLabel": "00:15",
      "title": "...",
      "instruction": "...",
      "isUnclear": false,
      "unclearNote": null,
      "isSafetyHygiene": true
    }
  ],
  "quiz": [
    {
      "question": "...",
      "options": ["A", "B", "C", "D"],
      "correctIndex": 1,
      "isSafetyRelated": true
    }
  ]
}`;

export async function processLessonWithAI(params: {
  title: string;
  description: string;
  roleName: string;
  videoPath: string | null;
  manualNotes?: string;
}): Promise<AiProcessingResult> {
  const notes = params.manualNotes?.trim() || "";
  if (!params.videoPath && !notes) {
    throw new AiError("AI üçün video və ya yazılı qeyd lazımdır.");
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AiError("AI qoşulmayıb: serverdə GEMINI_API_KEY yazılmayıb.");
  }

  const parts: Array<Record<string, unknown>> = [
    {
      text: `${SYSTEM_PROMPT}\n\nDərs başlığı: ${params.title}\nVəzifə: ${params.roleName}\nQeyd: ${params.description || ""}\nƏlavə mətn: ${notes}`,
    },
  ];
  let uploadedName: string | null = null;

  try {
    if (params.videoPath) {
      const absPath = path.join(process.cwd(), "public", params.videoPath.replace(/^\//, ""));
      const mimeType = videoMimeType(absPath);
      const { size } = await fs.promises.stat(absPath);
      if (size > MAX_VIDEO_BYTES) {
        throw new AiError("Video 2 GB-dan böyükdür, AI onu qəbul etmir. Videonu qısaldın.");
      }
      if (size <= INLINE_LIMIT_BYTES) {
        const data = (await fs.promises.readFile(absPath)).toString("base64");
        parts.push({ inline_data: { mime_type: mimeType, data } });
      } else {
        const file = await uploadToGemini(apiKey, absPath, size, mimeType);
        uploadedName = file.name;
        await waitUntilActive(apiKey, file);
        parts.push({ file_data: { mime_type: mimeType, file_uri: file.uri } });
      }
    }

    const res = await geminiFetch(
      apiKey,
      `${GEMINI_BASE}/v1beta/models/${GEMINI_MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
        }),
      }
    );
    return parseResult(await res.json());
  } catch (err) {
    if (err instanceof AiError) throw err;
    console.error("Gemini error:", err);
    throw new AiError("AI ilə əlaqə alınmadı. İnterneti yoxlayıb yenidən cəhd edin.");
  } finally {
    // Video Google serverində qalmasın (silinməsə, 48 saata özü silinir)
    if (uploadedName) {
      await geminiFetch(apiKey, `${GEMINI_BASE}/v1beta/${uploadedName}`, { method: "DELETE" }).catch(
        (err) => console.error("Gemini file delete error:", err)
      );
    }
  }
}

function videoMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return ext === ".webm" ? "video/webm" : ext === ".mov" ? "video/quicktime" : "video/mp4";
}

async function geminiFetch(apiKey: string, url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("x-goog-api-key", apiKey);
  const res = await fetch(url, {
    ...init,
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(5 * 60 * 1000),
  });
  if (!res.ok) {
    console.error("Gemini HTTP", res.status, (await res.text()).slice(0, 500));
    throw new AiError(httpErrorMessage(res.status));
  }
  return res;
}

function httpErrorMessage(status: number): string {
  if (status === 401 || status === 403) return "AI açarı qəbul edilmədi. GEMINI_API_KEY-i yoxlayın.";
  if (status === 429) return "AI limiti dolub. Bir az sonra yenidən cəhd edin.";
  if (status >= 500) return `AI xidməti hazırda cavab vermir (${status}). Bir az sonra yenidən cəhd edin.`;
  return `AI sorğunu qəbul etmədi (${status}).`;
}

interface GeminiFile {
  name: string;
  uri: string;
  state?: string;
}

async function uploadToGemini(
  apiKey: string,
  absPath: string,
  size: number,
  mimeType: string
): Promise<GeminiFile> {
  const start = await geminiFetch(apiKey, `${GEMINI_BASE}/upload/v1beta/files`, {
    method: "POST",
    headers: {
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(size),
      "X-Goog-Upload-Header-Content-Type": mimeType,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ file: { display_name: "telim-videosu" } }),
  });
  const uploadUrl = start.headers.get("x-goog-upload-url");
  if (!uploadUrl) throw new AiError("AI videonu qəbul etmədi. Yenidən cəhd edin.");

  // openAsBlob faylı diskdən oxuyur, böyük video yaddaşa tam yüklənmir
  const done = await geminiFetch(apiKey, uploadUrl, {
    method: "POST",
    headers: { "X-Goog-Upload-Offset": "0", "X-Goog-Upload-Command": "upload, finalize" },
    body: await fs.openAsBlob(absPath),
  });
  const { file } = (await done.json()) as { file?: GeminiFile };
  if (!file?.name || !file.uri) throw new AiError("AI videonu qəbul etmədi. Yenidən cəhd edin.");
  return file;
}

async function waitUntilActive(apiKey: string, file: GeminiFile): Promise<void> {
  const deadline = Date.now() + FILE_READY_TIMEOUT_MS;
  let state = file.state;
  while (state !== "ACTIVE") {
    if (state === "FAILED") {
      throw new AiError("AI bu videonu aça bilmədi. Başqa formatda (MP4) yükləyin.");
    }
    if (Date.now() > deadline) {
      throw new AiError("AI videonu vaxtında hazırlaya bilmədi. Yenidən cəhd edin.");
    }
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const res = await geminiFetch(apiKey, `${GEMINI_BASE}/v1beta/${file.name}`);
    state = ((await res.json()) as GeminiFile).state;
  }
}

function parseResult(data: {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
}): AiProcessingResult {
  const unreadable = "AI oxunaqlı cavab vermədi. Yenidən cəhd edin.";
  const rawText = (data.candidates?.[0]?.content?.parts || [])
    .filter((p) => typeof p.text === "string" && !p.thought)
    .map((p) => p.text)
    .join("")
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/, "");

  let parsed: Partial<AiProcessingResult>;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new AiError(unreadable);
  }

  const steps = (Array.isArray(parsed?.steps) ? parsed.steps : []).filter(
    (s) => s && typeof s.title === "string" && typeof s.instruction === "string"
  );
  const quiz = (Array.isArray(parsed?.quiz) ? parsed.quiz : []).filter(
    (q) =>
      q &&
      typeof q.question === "string" &&
      Array.isArray(q.options) &&
      Number.isInteger(q.correctIndex) &&
      q.correctIndex >= 0 &&
      q.correctIndex < q.options.length
  );
  if (steps.length === 0) {
    throw new AiError("AI videoda təlimat addımı tapmadı. Videoda səsin aydın olduğunu yoxlayın.");
  }

  return {
    provider: GEMINI_MODEL,
    transcript: typeof parsed.transcript === "string" ? parsed.transcript : "",
    steps,
    quiz,
  };
}
