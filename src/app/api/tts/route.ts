import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const raw = (req.nextUrl.searchParams.get("text") || "").trim();
  const clean = raw
    .replace(/\*\*/g, "")
    .replace(/[^\w\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!clean || clean.length > 48) {
    return NextResponse.json({ error: "Unsupported TTS text length" }, { status: 400 });
  }

  const upstreamUrl = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(clean)}&type=1`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6_000);

  try {
    const upstream = await fetch(upstreamUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
      },
      signal: controller.signal,
    });

    if (!upstream.ok) {
      return NextResponse.json({ error: "Upstream TTS unavailable" }, { status: 502 });
    }

    const contentType = upstream.headers.get("content-type") || "audio/mpeg";
    if (!contentType.includes("audio")) {
      return NextResponse.json({ error: "Upstream did not return audio" }, { status: 502 });
    }

    const audioBuffer = await upstream.arrayBuffer();
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "TTS proxy timeout" }, { status: 504 });
  } finally {
    clearTimeout(timer);
  }
}
