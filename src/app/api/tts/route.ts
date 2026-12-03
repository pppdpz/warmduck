import { NextRequest, NextResponse } from "next/server";

const MAX_TEXT_LEN = 800;
const CHUNK_LIMIT = 180;

function splitIntoChunks(text: string, maxLen = CHUNK_LIMIT): string[] {
  const sentences = text
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?。！？,;:])\s+/);

  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    const s = sentence.trim();
    if (!s) continue;

    if (s.length > maxLen) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      const words = s.split(/\s+/);
      let part = "";
      for (const word of words) {
        const next = part ? `${part} ${word}` : word;
        if (next.length > maxLen) {
          if (part) chunks.push(part);
          part = word.slice(0, maxLen);
        } else {
          part = next;
        }
      }
      if (part) chunks.push(part);
      continue;
    }

    const candidate = current ? `${current} ${s}` : s;
    if (candidate.length > maxLen) {
      if (current) chunks.push(current);
      current = s;
    } else {
      current = candidate;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

async function fetchGoogleEnGbChunk(chunk: string, signal: AbortSignal): Promise<Buffer> {
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=en-GB&client=tw-ob&q=${encodeURIComponent(
    chunk
  )}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
      Referer: "https://translate.google.com/",
    },
    signal,
  });

  if (!res.ok) {
    throw new Error(`Google TTS HTTP ${res.status}`);
  }
  const ct = res.headers.get("content-type") || "";
  if (!ct.includes("audio")) {
    throw new Error(`Unexpected content-type: ${ct}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

async function fetchYoudaoEnGbFallback(text: string, signal: AbortSignal): Promise<Buffer> {
  const cleaned = text
    .replace(/[^\w\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const url = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(cleaned)}&type=1`;
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
    },
    signal,
  });
  if (!res.ok) throw new Error(`Youdao TTS HTTP ${res.status}`);
  const ct = res.headers.get("content-type") || "";
  if (!ct.includes("audio")) throw new Error(`Unexpected content-type: ${ct}`);
  return Buffer.from(await res.arrayBuffer());
}

export async function GET(req: NextRequest) {
  const raw = (req.nextUrl.searchParams.get("text") || "").trim();
  const clean = raw.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();

  if (!clean) {
    return NextResponse.json({ error: "Missing text" }, { status: 400 });
  }

  const bounded = clean.slice(0, MAX_TEXT_LEN);
  const chunks = splitIntoChunks(bounded);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);

  try {
    let audioBuffer: Buffer;
    try {
      const parts = await Promise.all(
        chunks.map((c) => fetchGoogleEnGbChunk(c, controller.signal))
      );
      audioBuffer = Buffer.concat(parts);
    } catch {
      if (bounded.length <= 45) {
        audioBuffer = await fetchYoudaoEnGbFallback(bounded, controller.signal);
      } else {
        throw new Error("TTS upstream unavailable");
      }
    }

    return new NextResponse(new Uint8Array(audioBuffer), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(audioBuffer.length),
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (err) {
    console.error("[WARMDUCK_TTS_ERR]", err);
    return NextResponse.json({ error: "TTS service unavailable" }, { status: 502 });
  } finally {
    clearTimeout(timer);
  }
}
