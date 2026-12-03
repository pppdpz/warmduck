import { NextRequest, NextResponse } from "next/server";
import { PERSONAS } from "@/data/topics";
import { EvaluationResult, PersonaId } from "@/types/ielts";

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_PER_MIN = 8;
const DAILY_LIMIT_WINDOW_MS = 24 * 60 * 60 * 1000;
const DAILY_LIMIT_MAX = 30;
const ipMinHits = new Map<string, { count: number; resetAt: number }>();
const ipDayHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): { ok: boolean; reason?: string } {
  const now = Date.now();

  const minEntry = ipMinHits.get(ip);
  if (!minEntry || now > minEntry.resetAt) {
    ipMinHits.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else if (minEntry.count >= RATE_LIMIT_MAX_PER_MIN) {
    return { ok: false, reason: "请求太频繁啦，休息一分钟再来练习吧~" };
  } else {
    minEntry.count += 1;
  }

  const dayEntry = ipDayHits.get(ip);
  if (!dayEntry || now > dayEntry.resetAt) {
    ipDayHits.set(ip, { count: 1, resetAt: now + DAILY_LIMIT_WINDOW_MS });
  } else if (dayEntry.count >= DAILY_LIMIT_MAX) {
    return {
      ok: false,
      reason: "今天已经爆改 30 次啦！先去复习闪卡本，明天再来继续加油~",
    };
  } else {
    dayEntry.count += 1;
  }

  return { ok: true };
}

function validateUserAnswer(answer: string): string | null {
  const withoutUrls = answer
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\bwww\.\S+/gi, " ")
    .replace(/\b[a-z0-9-]+(?:\.[a-z0-9-]+)+\b/gi, " ")
    .trim();

  if (!withoutUrls) {
    return "这看起来像是一个网址而不是口语回答哦~ 试着用中英文写两句你的想法，或点右上角「填入示例」体验！";
  }

  const zhChars = withoutUrls.match(/[\u4e00-\u9fff]/g) || [];
  const enWords = withoutUrls.match(/[a-zA-Z]{2,}/g) || [];

  if (zhChars.length === 0 && enWords.length === 0) {
    return "请至少输入一句有意义的中英文口语回答哦，或点右上角「填入示例」快速体验~";
  }

  if (zhChars.length < 3 && enWords.length < 2) {
    return "回答太短啦，至少写完整的一小句话（允许中英夹杂），暖鸭才能帮你精准诊断和爆改哦~";
  }

  const compact = withoutUrls.replace(/\s+/g, "").toLowerCase();
  if (zhChars.length === 0 && new Set(compact).size <= 2) {
    return "检测到无意义重复字符，请认真输入一句你的口语回答再来试试吧~";
  }

  return null;
}

function buildEndpoint(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, "");
  if (trimmed.endsWith("/chat/completions")) return trimmed;
  if (trimmed.endsWith("/v1")) return `${trimmed}/chat/completions`;
  return `${trimmed}/v1/chat/completions`;
}

function extractJson(raw: string): EvaluationResult {
  const cleaned = raw.trim();
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : cleaned;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error("Model did not return valid JSON");
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as EvaluationResult;
}

const DEMO_FALLBACK: EvaluationResult = {
  overall_band: 5.5,
  sub_scores: { lr: 5.5, gra: 5.5, cc: 6.0, naturalness: 5.0 },
  persona_feedback:
    "（当前为演示模式，配置 LLM_API_KEY 后即可启用真实 AI 批改）意思表达很清晰！注意 homework 是不可数名词，另外把“刷手机”换成 scroll mindlessly 会瞬间地道很多~",
  rewrites: {
    band_65:
      "Yes, I stay up late quite often because I have **a lot of assignments**, and I usually spend time **browsing my phone** before bed, even though I know it is unhealthy.",
    band_75:
      "Yeah, I’m a bit of a **night owl**. I’m usually **swamped with** assignments, and I tend to **scroll mindlessly** on my phone to unwind, even though I know it **takes a toll on** my health.",
  },
  flashcards: [
    {
      phrase: "night owl",
      replaces: "经常熬夜的人",
      meaning_zh: "夜猫子、习惯晚睡的人",
      example_en: "I’ve always been a bit of a night owl, especially during exam week.",
      example_zh: "我一直都有点夜猫子属性，尤其是考试周的时候。",
    },
    {
      phrase: "scroll mindlessly",
      replaces: "刷手机",
      meaning_zh: "漫无目的地刷手机",
      example_en: "I tend to scroll mindlessly on my phone to unwind before bed.",
      example_zh: "我睡前总爱漫无目的地刷会儿手机放松一下。",
    },
    {
      phrase: "take a toll on",
      replaces: "be very bad for",
      meaning_zh: "对……造成损害/消耗",
      example_en: "Lack of sleep really takes a toll on my concentration the next day.",
      example_zh: "睡眠不足真的很影响我第二天的专注力。",
    },
  ],
  share_quote: "少背词典，把自己的大白话升级成地道 7.5+",
  isDemo: true,
};

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const limit = checkRateLimit(ip);
    if (!limit.ok) {
      return NextResponse.json(
        { error: limit.reason || "请求太频繁啦，休息一分钟再来练习吧~" },
        { status: 429 }
      );
    }

    const body = (await req.json()) as {
      question?: string;
      userAnswer?: string;
      persona?: PersonaId;
      useDemo?: boolean;
    };

    const question = (body.question || "").trim();
    const userAnswer = (body.userAnswer || "").trim();
    const personaId: PersonaId = body.persona || "gentle";

    if (!question || !userAnswer) {
      return NextResponse.json({ error: "请先输入题目和你的回答" }, { status: 400 });
    }

    if (userAnswer.length > 1500) {
      return NextResponse.json({ error: "单次回答请控制在 1500 字以内" }, { status: 400 });
    }

    const validationError = validateUserAnswer(userAnswer);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    const apiKey = process.env.LLM_API_KEY?.trim();
    const baseUrl = process.env.LLM_BASE_URL?.trim();
    const model = process.env.LLM_MODEL?.trim();

    if (
      body.useDemo ||
      !apiKey ||
      apiKey === "your_api_key_here" ||
      !baseUrl ||
      !model
    ) {
      return NextResponse.json(DEMO_FALLBACK);
    }

    const personaObj = PERSONAS.find((p) => p.id === personaId) || PERSONAS[0];

    const systemPrompt = `You are WarmDuck, an expert IELTS speaking coach (covering Part 1, Part 2, and Part 3) and warm study companion.
Persona: ${personaObj.label} (${personaObj.promptRole}).

CRITICAL ANTI-HALLUCINATION & SCORING RULES:
- Base your evaluation STRICTLY on the literal text inside "User's raw answer". NEVER invent, assume, or quote any words, phrases, or grammar mistakes that do NOT actually appear in the user's raw answer.
- Score honestly from 0.0 to 9.0 (step 0.5) using real IELTS criteria — NEVER default to 5.5:
  * 0.0–2.5: Gibberish, nonsense, or completely unintelligible text.
  * 3.0–4.5: Extremely short, severely off-topic, or major errors impeding comprehension.
  * 5.0–6.0: On-topic and understandable, but relies on basic words, Chinese code-switching, or Chinglish structures.
  * 6.5–7.5: Fluent, on-topic, well-developed with good vocabulary and only minor slips.
  * 8.0–9.0: Natural, idiomatic, precise, and virtually error-free native-like speech.
- If the user's answer is off-topic or nonsensical, explicitly point that out in persona_feedback (without fabricating quotes), score it accurately low (0.0–4.0), and provide Band 6.5 / Band 7.5+ model answers for the IELTS Question as a helpful reference.

Tasks:
1. Evaluate overall_band and 4 sub_scores: lr (Lexical Resource), gra (Grammar), cc (Coherence), naturalness (Native Idiomaticity), all numbers from 0.0 to 9.0 (step 0.5).
2. Write short, punchy feedback (2-3 sentences in Chinese) strictly in the chosen Persona's tone. Cite ONLY actual issues present in the user's raw answer.
3. Rewrite the user's answer into TWO versions while preserving their original meaning and naturally translating any Chinese words (or write model answers if off-topic):
   - band_65: Clear, natural, error-free, achievable for Band 6.5. Wrap 2-3 key upgraded phrases in **double asterisks**.
   - band_75: Idiomatic, native-like collocations for Band 7.5+. Wrap 3-4 key upgraded phrases in **double asterisks**.
4. Extract 3 high-value phrases from band_75 as personal flashcards. For "replaces", link to an actual expression from the user's raw answer (or a common basic expression if off-topic).
5. Write a short one-line Chinese quote (under 22 chars) for their daily study share card.

Return ONLY a valid JSON object (no markdown fences, no extra text) with these exact keys and types:
{
  "overall_band": <number 0.0-9.0>,
  "sub_scores": { "lr": <number>, "gra": <number>, "cc": <number>, "naturalness": <number> },
  "persona_feedback": "<string>",
  "rewrites": { "band_65": "<string>", "band_75": "<string>" },
  "flashcards": [
    {
      "phrase": "<string>",
      "replaces": "<string>",
      "meaning_zh": "<string>",
      "example_en": "<string>",
      "example_zh": "<string>"
    }
  ],
  "share_quote": "<string>"
}`;

    const endpoint = buildEndpoint(baseUrl);
    const basePayload = {
      model,
      temperature: 0.7,
      max_tokens: 1600,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `IELTS Question: ${question}\nUser's raw answer: ${userAnswer}`,
        },
      ],
    };

    const callUpstream = async (withFastOptions: boolean) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 22_000);
      try {
        const payload = withFastOptions
          ? {
              ...basePayload,
              enable_thinking: false,
              thinking: { type: "disabled" },
              response_format: { type: "json_object" },
            }
          : basePayload;

        return await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }
    };

    let upstream = await callUpstream(true);
    if (upstream.status === 400) {
      // Fallback for OpenAI-compatible providers that reject thinking/json_object params
      upstream = await callUpstream(false);
    }

    if (!upstream.ok) {
      const errText = await upstream.text();
      return NextResponse.json(
        {
          error: `模型接口调用失败 (${upstream.status})，请检查 LLM_API_KEY 与 LLM_MODEL 配置`,
          detail: errText.slice(0, 300),
        },
        { status: 502 }
      );
    }

    const data = await upstream.json();
    const content: string = data?.choices?.[0]?.message?.content || "";
    const parsed = extractJson(content);

    return NextResponse.json(parsed);
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return NextResponse.json(
        { error: "AI 批改响应超时，请稍后重试一次~" },
        { status: 504 }
      );
    }
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `解析 AI 结果失败：${message}` },
      { status: 500 }
    );
  }
}
