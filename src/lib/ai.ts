import fs from "node:fs";
import path from "node:path";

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
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  // If GEMINI_API_KEY is configured, try Gemini 2.5 Flash (supports both AI Studio AIza... and Vertex Express AQ....)
  let fallbackReason = "";
  if (apiKey) {
    try {
      const parts: Array<Record<string, unknown>> = [
        {
          text: `${SYSTEM_PROMPT}\n\nDərs başlığı: ${params.title}\nVəzifə: ${params.roleName}\nQeyd: ${params.description || ""}\nƏlavə mətn: ${params.manualNotes || ""}`,
        },
      ];

      if (params.videoPath) {
        const absPath = path.join(process.cwd(), "public", params.videoPath.replace(/^\//, ""));
        if (fs.existsSync(absPath)) {
          const stat = fs.statSync(absPath);
          // Inline base64 for videos up to 15MB
          if (stat.size <= 15 * 1024 * 1024) {
            const ext = path.extname(absPath).toLowerCase();
            const mimeType =
              ext === ".webm" ? "video/webm" : ext === ".mov" ? "video/quicktime" : "video/mp4";
            parts.push({
              inline_data: {
                mime_type: mimeType,
                data: fs.readFileSync(absPath).toString("base64"),
              },
            });
          }
        }
      }

      const modelCandidates = ["gemini-3.5-flash-lite"];

      for (const modelName of modelCandidates) {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json",
            },
          }),
        });

        if (res.ok) {
          const data = await res.json();
          const resParts: Array<{ text?: string; thought?: boolean }> =
            data?.candidates?.[0]?.content?.parts || [];
          const textPart =
            resParts.find((p) => typeof p.text === "string" && !p.thought) ||
            resParts.find((p) => typeof p.text === "string");
          const rawText = textPart?.text
            ?.replace(/^```json\s*/i, "")
            .replace(/^```\s*/i, "")
            .replace(/\s*```$/i, "")
            .trim();

          if (rawText) {
            const parsed = JSON.parse(rawText);
            if (Array.isArray(parsed.steps) && Array.isArray(parsed.quiz)) {
              return {
                provider: modelName,
                transcript: parsed.transcript || "",
                steps: parsed.steps,
                quiz: parsed.quiz,
              };
            }
          }
        } else {
          fallbackReason = `Gemini HTTP ${res.status}`;
        }
      }
    } catch (err) {
      console.error("Gemini API fallback to demo processor:", err);
      fallbackReason = "Gemini şəbəkə xətası";
    }
  }

  // Zero-cost local Demo AI Processor (realistic Azerbaijani restaurant SOP + anti-hallucination flags)
  const topic = params.title.trim();
  const extra = params.manualNotes?.trim();

  const transcript = extra
    ? `${extra} [mətbəx fon səsi — 00:48 hissəsində dəqiq ölçü/vaxt aydın eşidilmədi]`
    : `Salam, bu gün "${topic}" prosesini göstərirəm. Əvvəlcə əllərimizi 20 saniyə sabunla yuyub iş sahəsini dezinfeksiya edirik. Avadanlığı və lazımi ləvazimatları yoxlayırıq. [fon səs-küyü: 00:42–00:49 arasında dəqiq doza/temperatur hissəsi aydın eşidilmir]. İş bitdikdən sonra sahəni təmizləyib növbəti işçiyə hazır vəziyyətdə təhvil veririk.`;

  const steps: GeneratedStep[] = [
    {
      timestampLabel: "00:08",
      title: "Əl gigiyenası və iş sahəsinin hazırlanması",
      instruction: `"${topic}" işinə başlamazdan əvvəl əlləri minimum 20 saniyə yuyun, təmiz forma/əlcək geyinin və iş səthini dezinfeksiya edin.`,
      isUnclear: false,
      unclearNote: null,
      isSafetyHygiene: true,
    },
    {
      timestampLabel: "00:25",
      title: "Avadanlıq və ləvazimatların yoxlanması",
      instruction: `${params.roleName} bölməsində tələb olunan avadanlıqların saz və təmiz olduğunu yoxlayın; nasazlıq varsa növbə rəhbərinə bildirin.`,
      isUnclear: false,
      unclearNote: null,
      isSafetyHygiene: false,
    },
    {
      timestampLabel: "00:42",
      title: "Əsas icra parametri [AYDIN DEYİL — YOXLAYIN]",
      instruction:
        "Videonun 00:42–00:49 hissəsində fon səs-küyü səbəbindən dəqiq miqdar/temperatur aydın eşidilmədi. AI bu hissəni uydurmadı — təlimçi dəqiq rəqəmi əlavə etməlidir.",
      isUnclear: true,
      unclearNote: "00:42–00:49 aralığında səs-küy var. Dəqiq ölçü, vaxt və ya temperaturu əllə təsdiqləyin.",
      isSafetyHygiene: false,
    },
    {
      timestampLabel: "01:12",
      title: "Təhlükəsiz yekunlaşdırma və təmizlik",
      instruction:
        "Prosesi bitirdikdən sonra isti səthləri/avadanlığı təhlükəsiz rejimə keçirin, səthi təmizləyin və tullantıları müvafiq qutuya atın.",
      isUnclear: false,
      unclearNote: null,
      isSafetyHygiene: true,
    },
  ];

  const quiz: GeneratedQuiz[] = [
    {
      question: `"${topic}" prosesinə başlamazdan əvvəl ilk vacib gigiyena addımı hansıdır?`,
      options: [
        "Dərhal işə başlamaq",
        "Əlləri minimum 20 saniyə yumaq və iş səthini dezinfeksiya etmək",
        "Yalnız günün sonunda təmizləmək",
        "Həmkarından soruşmaq",
      ],
      correctIndex: 1,
      isSafetyRelated: true,
    },
    {
      question: "Avadanlıqda nasazlıq və ya təhlükəli hal müşahidə etdikdə nə etməlisiniz?",
      options: [
        "İşlətməyə davam etmək",
        "Özbaşına sökmək",
        "İşi dayandırıb dərhal növbə rəhbərinə məlumat vermək",
        "Növbəti günə saxlamaq",
      ],
      correctIndex: 2,
      isSafetyRelated: true,
    },
    {
      question: "Proses başa çatdıqdan sonra iş sahəsi necə təhvil verilməlidir?",
      options: [
        "Avadanlıq təhlükəsiz rejimə keçirilmiş və səth təmizlənmiş halda",
        "Olduğu kimi saxlanılaraq",
        "Yalnız həftəsonu yuyularaq",
        "Təmizlik işçisini gözləyərək",
      ],
      correctIndex: 0,
      isSafetyRelated: false,
    },
  ];

  return {
    provider: fallbackReason
      ? `demo-az-stt (${fallbackReason})`
      : "demo-az-stt (pulsuz lokal rejim)",
    transcript,
    steps,
    quiz,
  };
}
