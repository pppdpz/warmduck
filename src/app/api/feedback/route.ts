import { NextRequest, NextResponse } from "next/server";

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_PER_MIN = 5;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkFeedbackLimit(ip: string): boolean {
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

function buildWebhookPayload(webhookUrl: string, content: string) {
  const lower = webhookUrl.toLowerCase();
  if (lower.includes("feishu.cn") || lower.includes("larksuite.com")) {
    return {
      msg_type: "text",
      content: { text: content },
    };
  }
  if (lower.includes("weixin.qq.com") || lower.includes("dingtalk.com")) {
    return {
      msgtype: "text",
      text: { content },
    };
  }
  return { text: content };
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!checkFeedbackLimit(ip)) {
      return NextResponse.json(
        { error: "提交太频繁啦，休息一分钟再吐槽吧~" },
        { status: 429 }
      );
    }

    const body = (await req.json()) as {
      text?: string;
      contact?: string;
      userAgent?: string;
    };

    const text = (body.text || "").trim();
    const contact = (body.contact || "").trim();

    if (text.length < 2) {
      return NextResponse.json(
        { error: "再多写两个字吧，暖鸭想听清你的建议~" },
        { status: 400 }
      );
    }

    if (text.length > 1000) {
      return NextResponse.json(
        { error: "吐槽内容请控制在 1000 字以内哦" },
        { status: 400 }
      );
    }

    const timestamp = new Date().toLocaleString("zh-CN", {
      timeZone: "Asia/Shanghai",
      hour12: false,
    });

    const record = {
      text,
      contact: contact || "未留联系方式",
      time: timestamp,
      ua: (body.userAgent || req.headers.get("user-agent") || "").slice(0, 120),
    };

    // Always log structured feedback so it is visible in Netlify Function logs
    console.info("[WARMDUCK_FEEDBACK]", JSON.stringify(record));

    const webhookUrl = process.env.FEEDBACK_WEBHOOK_URL?.trim();
    let delivered = false;

    if (webhookUrl) {
      const message = [
        "🦆 WarmDuck 收到新吐槽/建议",
        `⏰ 时间：${record.time}`,
        `💬 内容：${record.text}`,
        `📮 联系：${record.contact}`,
      ].join("\n");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8_000);
      try {
        const res = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildWebhookPayload(webhookUrl, message)),
          signal: controller.signal,
        });
        delivered = res.ok;
        if (!res.ok) {
          console.error("[WARMDUCK_FEEDBACK_WEBHOOK_ERR]", res.status, await res.text());
        }
      } catch (err) {
        console.error("[WARMDUCK_FEEDBACK_WEBHOOK_EXC]", err);
      } finally {
        clearTimeout(timer);
      }
    }

    return NextResponse.json({
      ok: true,
      delivered,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `提交失败：${message}` },
      { status: 500 }
    );
  }
}
