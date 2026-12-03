import { NextRequest, NextResponse } from "next/server";

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_PER_MIN = 12;
const MAX_AUDIO_BYTES = 4 * 1024 * 1024; // 4MB (~2 minutes of 16kHz mono WAV)
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || now > entry.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_PER_MIN) return false;
  entry.count += 1;
  return true;
}

function buildTranscriptionsEndpoint(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, "");
  if (trimmed.endsWith("/audio/transcriptions")) return trimmed;
  if (trimmed.endsWith("/v1")) return `${trimmed}/audio/transcriptions`;
  return `${trimmed}/v1/audio/transcriptions`;
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!checkLimit(ip)) {
      return NextResponse.json(
        { error: "语音转写太频繁啦，稍等一分钟再试~" },
        { status: 429 }
      );
    }

    const apiKey = process.env.LLM_API_KEY?.trim();
    const baseUrl = process.env.LLM_BASE_URL?.trim();
    const asrModel = process.env.ASR_MODEL?.trim() || "GLM-ASR-2512";

    if (!apiKey || apiKey === "your_api_key_here" || !baseUrl) {
      return NextResponse.json(
        { error: "服务端未配置语音识别密钥，请联系管理员" },
        { status: 500 }
      );
    }

    const incoming = await req.formData();
    const file = incoming.get("file");
    if (!(file instanceof Blob)) {
      return NextResponse.json({ error: "未收到音频文件" }, { status: 400 });
    }

    if (file.size < 1000) {
      return NextResponse.json(
        { error: "录音时间太短啦，多说两句试试~" },
        { status: 400 }
      );
    }

    if (file.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "单次录音过长，请控制在 60 秒以内哦" },
        { status: 400 }
      );
    }

    const upstreamForm = new FormData();
    upstreamForm.append("model", asrModel);
    upstreamForm.append("file", file, "recording.wav");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18_000);

    try {
      const upstream = await fetch(buildTranscriptionsEndpoint(baseUrl), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        body: upstreamForm,
        signal: controller.signal,
      });

      if (!upstream.ok) {
        const errText = await upstream.text();
        console.error("[WARMDUCK_ASR_ERR]", upstream.status, errText.slice(0, 300));
        return NextResponse.json(
          { error: `语音识别服务暂时不可用 (${upstream.status})，请重试` },
          { status: 502 }
        );
      }

      const data = (await upstream.json()) as { text?: string };
      const text = (data.text || "").trim();
      return NextResponse.json({ text });
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return NextResponse.json(
        { error: "语音识别超时，请缩短录音或重试一次~" },
        { status: 504 }
      );
    }
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `语音识别失败：${message}` },
      { status: 500 }
    );
  }
}
