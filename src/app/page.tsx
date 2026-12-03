"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  RefreshCw,
  Mic,
  MicOff,
  Volume2,
  BookmarkPlus,
  Check,
  Download,
  RotateCcw,
  Trash2,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  X,
  ExternalLink,
} from "lucide-react";
import { toPng } from "html-to-image";
import { IELTS_TOPICS, PERSONAS } from "@/data/topics";
import { trackEvent } from "@/lib/analytics";
import {
  EvaluationResult,
  FlashcardItem,
  PersonaId,
  StoredFlashcard,
} from "@/types/ielts";

const STORAGE_KEY = "warmduck_flashcards_v1";
const PRACTICE_COUNT_KEY = "warmduck_practice_count_v1";
const FEEDBACK_URL = process.env.NEXT_PUBLIC_FEEDBACK_URL || "";

type TopicFilter = "ALL" | "Part 1" | "Part 2" | "Part 3";

function renderHighlightedText(text: string) {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      const inner = part.slice(2, -2);
      return (
        <span
          key={idx}
          className="bg-[#FFF1E6] text-[#B86843] px-1.5 py-0.5 rounded-md font-medium mx-0.5"
        >
          {inner}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderFeedbackText(text: string) {
  const parts = text.split(/(\*\*[^*]+?\*\*|`[^`]+?`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#3D342E]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <span
          key={idx}
          className="bg-[#FFF1E6] text-[#B86843] px-1 py-0.5 rounded font-medium mx-0.5"
        >
          {part.slice(1, -1)}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part.replace(/\*\*/g, "")}</React.Fragment>;
  });
}

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<1 | 2 | 3>(1);
  const [topicFilter, setTopicFilter] = useState<TopicFilter>("ALL");
  const [topicIdx, setTopicIdx] = useState(0);
  const [customMode, setCustomMode] = useState(false);
  const [customQuestion, setCustomQuestion] = useState("");
  const [persona, setPersona] = useState<PersonaId>("gentle");
  const [userAnswer, setUserAnswer] = useState("");

  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackContact, setFeedbackContact] = useState("");
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);

  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState("正在阅读你的回答...");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<EvaluationResult | null>(null);
  const [selectedBand, setSelectedBand] = useState<"6.5" | "7.5">("7.5");

  const [flashcards, setFlashcards] = useState<StoredFlashcard[]>([]);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [practiceCount, setPracticeCount] = useState(1);

  const [isListening, setIsListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<"zh-CN" | "en-US">("zh-CN");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const posterRef = useRef<HTMLDivElement | null>(null);
  const answerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const voiceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const filteredTopics =
    topicFilter === "ALL"
      ? IELTS_TOPICS
      : IELTS_TOPICS.filter((t) => t.part === topicFilter);
  const safeIdx = topicIdx % filteredTopics.length;
  const currentTopic = filteredTopics[safeIdx] || IELTS_TOPICS[0];
  const currentPersonaObj =
    PERSONAS.find((p) => p.id === persona) || PERSONAS[0];

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        setFlashcards(JSON.parse(raw));
      }
      const countRaw = localStorage.getItem(PRACTICE_COUNT_KEY);
      if (countRaw) {
        setPracticeCount(Math.max(1, Number(countRaw) || 1));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    const duration = msg.length > 20 ? 4200 : 2400;
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, duration);
  };

  const persistFlashcards = (next: StoredFlashcard[]) => {
    setFlashcards(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleSelectFilter = (filter: TopicFilter) => {
    setTopicFilter(filter);
    setTopicIdx(0);
    setCustomMode(false);
    setUserAnswer("");
  };

  const handleNextTopic = () => {
    const next = (safeIdx + 1) % filteredTopics.length;
    setTopicIdx(next);
    setCustomMode(false);
    setUserAnswer("");
  };

  const handleSubmitFeedback = async () => {
    const trimmed = feedbackText.trim();
    if (trimmed.length < 2) {
      showToast("先写两句你的建议或吐槽吧~");
      return;
    }
    if (feedbackSubmitting) return;

    setFeedbackSubmitting(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmed,
          contact: feedbackContact.trim(),
          userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "提交失败，请稍后重试");
        return;
      }

      try {
        const existing = JSON.parse(
          localStorage.getItem("warmduck_feedbacks_v1") || "[]"
        );
        existing.push({
          text: trimmed,
          contact: feedbackContact.trim(),
          at: Date.now(),
        });
        localStorage.setItem("warmduck_feedbacks_v1", JSON.stringify(existing));
      } catch {
        // ignore
      }

      trackEvent("submit_feedback", {
        has_contact: Boolean(feedbackContact.trim()),
      });
      setFeedbackText("");
      setFeedbackContact("");
      setFeedbackOpen(false);
      showToast("收到你的吐槽啦！感谢帮 WarmDuck 变更好 🦆");
    } catch {
      showToast("网络开小差了，请稍后再试一次~");
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  const handleVoiceInput = () => {
    if (isListening) {
      if (voiceTimeoutRef.current) {
        clearTimeout(voiceTimeoutRef.current);
        voiceTimeoutRef.current = null;
      }
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
    if (/MicroMessenger/i.test(ua)) {
      answerInputRef.current?.focus();
      showToast(
        "微信内暂不支持网页麦克风，可直接点手机键盘上的语音听写（支持中英混输），或点右上角 ⋯ 在浏览器打开 🎙️"
      );
      return;
    }

    type SpeechRecEvent = {
      resultIndex?: number;
      results: ArrayLike<{
        isFinal?: boolean;
        0?: { transcript?: string };
      }>;
    };

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: (e: SpeechRecEvent) => void;
        onerror: (e: { error?: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: (e: SpeechRecEvent) => void;
        onerror: (e: { error?: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      answerInputRef.current?.focus();
      showToast("当前浏览器暂不支持网页语音，可直接用系统听写或手机键盘麦克风 🎙️");
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = voiceLang;
    recognition.continuous = true;
    recognition.interimResults = true;

    const baseText = userAnswer.trim();
    let gotAnyResult = false;

    const clearVoiceTimer = () => {
      if (voiceTimeoutRef.current) {
        clearTimeout(voiceTimeoutRef.current);
        voiceTimeoutRef.current = null;
      }
    };

    recognition.onresult = (event) => {
      gotAnyResult = true;
      clearVoiceTimer();
      let combined = "";
      for (let i = 0; i < event.results.length; i += 1) {
        const piece = event.results[i]?.[0]?.transcript || "";
        combined += piece;
      }
      const trimmed = combined.trim();
      if (trimmed) {
        setUserAnswer(baseText ? `${baseText} ${trimmed}` : trimmed);
      }
    };

    recognition.onerror = (event) => {
      clearVoiceTimer();
      setIsListening(false);
      const code = event?.error || "";
      if (code === "aborted") return;
      if (code === "not-allowed" || code === "service-not-allowed" || code === "audio-capture") {
        answerInputRef.current?.focus();
        showToast("未开启麦克风权限，请在浏览器允许麦克风，或直接用系统听写/键盘语音 🎙️");
      } else if (code === "no-speech") {
        showToast("没有听到声音哦，靠近麦克风再试一次吧");
      } else if (code === "network") {
        answerInputRef.current?.focus();
        showToast("浏览器语音服务连不上（国内 Chrome 常受限），建议用系统听写（Mac 双击 Fn）或打字 🎙️");
      } else {
        answerInputRef.current?.focus();
        showToast("网页语音暂不可用，建议直接用系统听写或手机键盘语音输入 🎙️");
      }
    };

    recognition.onend = () => {
      clearVoiceTimer();
      setIsListening(false);
    };

    try {
      recognitionRef.current = recognition;
      setIsListening(true);
      trackEvent("use_voice_input", { lang: voiceLang });
      answerInputRef.current?.focus();
      recognition.start();
      showToast(
        voiceLang === "zh-CN"
          ? "🎙️ 正在聆听（中英混说模式），说话会自动写入输入框..."
          : "🎙️ 正在聆听（纯英文模式），说话会自动写入输入框..."
      );

      voiceTimeoutRef.current = setTimeout(() => {
        if (!gotAnyResult) {
          try {
            recognition.stop();
          } catch {
            // ignore
          }
          setIsListening(false);
          answerInputRef.current?.focus();
          showToast(
            "6 秒内未收到浏览器语音结果（国内 Chrome 常无法连接语音服务），建议用系统听写（Mac 双击 Fn）或直接打字 🎙️"
          );
        }
      }, 6500);
    } catch {
      clearVoiceTimer();
      setIsListening(false);
      answerInputRef.current?.focus();
      showToast("无法启动网页麦克风，可直接用系统听写或键盘语音输入 🎙️");
    }
  };

  const handleEvaluate = async () => {
    const q = customMode ? customQuestion.trim() : currentTopic.questionEn;
    if (!q) {
      showToast("请先输入你的雅思题目");
      return;
    }
    if (!userAnswer.trim()) {
      showToast("先说或写两句你的想法吧，允许中英夹杂哦");
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setLoadingStage("正在阅读你的表达...");
    trackEvent("click_evaluate", {
      persona,
      part: customMode ? "custom" : currentTopic.part,
    });

    const t1 = setTimeout(() => setLoadingStage("正在按雅思四维标准诊断..."), 1500);
    const t2 = setTimeout(() => setLoadingStage("正在升级 7.5+ 地道表达与闪卡..."), 3200);

    try {
      const res = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: q,
          userAnswer: userAnswer.trim(),
          persona,
        }),
      });

      const rawText = await res.text();
      let data: (EvaluationResult & { error?: string }) | null = null;
      try {
        data = JSON.parse(rawText) as EvaluationResult & { error?: string };
      } catch {
        data = null;
      }

      if (!res.ok || !data) {
        if (res.status === 504 || res.status === 502) {
          setErrorMsg("AI 响应稍微超时了，请再点一次重试~");
        } else {
          setErrorMsg(data?.error || `请求失败 (${res.status})，请稍后重试`);
        }
        return;
      }

      setResult(data as EvaluationResult);
      setSelectedBand("7.5");
      setActiveTab(2);
      trackEvent("evaluate_success", {
        overall_band: data.overall_band,
        persona,
      });

      const nextCount = practiceCount + 1;
      setPracticeCount(nextCount);
      try {
        localStorage.setItem(PRACTICE_COUNT_KEY, String(nextCount));
      } catch {
        // ignore
      }

      if (data.isDemo) {
        showToast("当前为演示结果，填入 LLM_API_KEY 后启用真实 AI");
      }
    } catch {
      setErrorMsg("网络开小差了，请检查服务是否启动");
    } finally {
      clearTimeout(t1);
      clearTimeout(t2);
      setLoading(false);
    }
  };

  const speakWithSynthesis = (clean: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      showToast("当前浏览器暂不支持整段语音朗读，可在 Safari 打开试试哦");
      return;
    }

    const synth = window.speechSynthesis;
    const triggerSpeak = () => {
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = "en-GB";
      utter.rate = 0.95;

      const voices = synth.getVoices ? synth.getVoices() : [];
      const gbVoice =
        voices.find((v) => /en[-_]GB/i.test(v.lang)) ||
        voices.find((v) => /^en/i.test(v.lang));
      if (gbVoice) {
        utter.voice = gbVoice;
      }

      let started = false;
      const silentTimer = setTimeout(() => {
        if (!started) {
          const isWeChat = /MicroMessenger/i.test(navigator.userAgent || "");
          showToast(
            isWeChat
              ? "微信内长句朗读可能受静音键或系统限制，请关闭侧边静音键，或点右上角 ⋯ 在 Safari 打开 🔊"
              : "未检测到系统发声，请检查设备静音开关或音量设置 🔊"
          );
        }
      }, 1500);

      utter.onstart = () => {
        started = true;
        clearTimeout(silentTimer);
        showToast("🔊 正在英音朗读...");
      };
      utter.onerror = () => {
        clearTimeout(silentTimer);
        showToast("朗读失败，请检查设备静音开关或在 Safari 打开试试 🔊");
      };

      synth.speak(utter);
    };

    if (synth.speaking || synth.pending) {
      synth.cancel();
      setTimeout(triggerSpeak, 80);
    } else {
      triggerSpeak();
    }
  };

  const handleSpeak = (rawText: string) => {
    if (typeof window === "undefined") return;
    const clean = rawText.replace(/\*\*/g, "").trim();
    if (!clean) return;

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    // For short phrases / flashcards, use server-proxied real British English MP3
    // which plays reliably inside WeChat iOS/Android webviews regardless of silent switch.
    const normalizedPhrase = clean
      .replace(/[^\w\s'-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (normalizedPhrase.length > 0 && normalizedPhrase.length <= 42) {
      const audio = new Audio(`/api/tts?text=${encodeURIComponent(normalizedPhrase)}`);
      audioRef.current = audio;
      audio
        .play()
        .then(() => {
          showToast("🔊 正在播放真人英音...");
        })
        .catch(() => {
          speakWithSynthesis(clean);
        });
      return;
    }

    speakWithSynthesis(clean);
  };

  const isSaved = (phrase: string) =>
    flashcards.some((c) => c.phrase.toLowerCase() === phrase.toLowerCase());

  const handleCollectCard = (card: FlashcardItem) => {
    if (isSaved(card.phrase)) {
      showToast("这张闪卡已经在你的本子里啦");
      return;
    }
    const newCard: StoredFlashcard = {
      ...card,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      mastered: false,
      createdAt: Date.now(),
    };
    persistFlashcards([newCard, ...flashcards]);
    trackEvent("collect_flashcard", { phrase: card.phrase });
    showToast(`已收入闪卡：${card.phrase}`);
  };

  const handleToggleMastered = (id: string, mastered: boolean) => {
    const next = flashcards.map((c) => (c.id === id ? { ...c, mastered } : c));
    persistFlashcards(next);
    showToast(mastered ? "太棒了！已标记记住" : "已保留为待复习");
  };

  const handleDeleteCard = (id: string) => {
    const next = flashcards.filter((c) => c.id !== id);
    persistFlashcards(next);
    setCardIdx(0);
    setFlipped(false);
    showToast("已移除该闪卡");
  };

  const handleDownloadPoster = async () => {
    if (!posterRef.current) return;
    try {
      const dataUrl = await toPng(posterRef.current, { pixelRatio: 2 });
      const link = document.createElement("a");
      link.download = `warmduck-day-${practiceCount}.png`;
      link.href = dataUrl;
      link.click();
      trackEvent("save_poster", { practice_count: practiceCount });
      showToast("战报图已保存，快去打卡吧！");
    } catch {
      showToast("保存失败，可以直接手机截屏哦");
    }
  };

  const activeFlashcard = flashcards[cardIdx] || null;
  const posterPhrases =
    result?.flashcards.map((f) => f.phrase) ||
    flashcards.slice(0, 3).map((f) => f.phrase);

  return (
    <main className="min-h-screen bg-[#F8F4EE] text-[#3D342E] flex justify-center sm:py-8 sm:px-4">
      <div className="w-full max-w-[460px] bg-[#FCF9F5] sm:rounded-[32px] sm:border sm:border-[#EDE3D7] sm:shadow-[0_24px_60px_-16px_rgba(120,92,68,0.12)] flex flex-col min-h-screen sm:min-h-[760px] justify-between p-4 pb-12 sm:p-5">
        <div>
          {/* Top Bar */}
          <header className="flex items-center justify-between gap-2 pb-3.5 mb-4 border-b border-[#F2E9DF]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 shrink-0 rounded-2xl bg-[#FDF0E7] border border-[#F5DFCE] flex items-center justify-center text-lg">
                🦆
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-semibold tracking-tight text-[#3D342E] leading-none">
                  WarmDuck
                </h1>
                <p className="text-[11px] sm:text-xs text-[#9E8F84] mt-1 truncate">
                  Speak Warm, Score High · 免登录开练
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => {
                  setFeedbackOpen(true);
                  trackEvent("open_feedback");
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#FAF3EB] text-[#8E7F74] text-xs font-medium whitespace-nowrap shrink-0 hover:text-[#D47F58] hover:bg-[#F5E9DC] transition"
                title="提建议 / 吐槽"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>吐槽</span>
              </button>
              <button
                onClick={() => setActiveTab(3)}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#F7EFE6] text-[#9C6648] text-xs font-medium whitespace-nowrap shrink-0 hover:bg-[#F1E6D9] transition"
              >
                <span>闪卡本</span>
                <span className="px-1.5 py-0.5 rounded-full bg-[#E89872] text-white text-[11px] leading-none">
                  {flashcards.length}
                </span>
              </button>
            </div>
          </header>

          {/* TAB 1: PRACTICE */}
          {activeTab === 1 && (
            <section className="space-y-4">
              {/* Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(
                  [
                    { id: "ALL", label: `全部 ${IELTS_TOPICS.length}` },
                    { id: "Part 1", label: "口语 Part 1" },
                    { id: "Part 2", label: "口语 Part 2" },
                    { id: "Part 3", label: "口语 Part 3" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleSelectFilter(item.id)}
                    className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium transition ${
                      topicFilter === item.id && !customMode
                        ? "bg-[#E89872] text-white"
                        : "bg-[#F6EFE6] text-[#7D6D62] hover:bg-[#EFE4D7]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Topic Card */}
              <div className="bg-white border border-[#F0E7DC] rounded-2xl p-4 shadow-[0_2px_10px_rgba(140,110,85,0.03)]">
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#B87250] bg-[#FFF4EC] px-2.5 py-0.5 rounded-md">
                      {customMode
                        ? "自定义题目"
                        : `${currentTopic.part} · ${currentTopic.tag} (${safeIdx + 1}/${filteredTopics.length})`}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-[#9E8F84]">
                    <button
                      onClick={() => setCustomMode(!customMode)}
                      className="hover:text-[#D47F58] transition"
                    >
                      {customMode ? "用内置真题" : "自己出题"}
                    </button>
                    {!customMode && (
                      <button
                        onClick={handleNextTopic}
                        className="inline-flex items-center gap-1 hover:text-[#D47F58] transition"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>换一题</span>
                      </button>
                    )}
                  </div>
                </div>

                {customMode ? (
                  <input
                    type="text"
                    value={customQuestion}
                    onChange={(e) => setCustomQuestion(e.target.value)}
                    placeholder="粘贴你想练的雅思口语题目..."
                    className="w-full text-sm bg-[#FBF7F2] border border-[#EFE6DA] rounded-xl px-3 py-2.5 text-[#3D342E] focus:outline-none focus:border-[#E89872]"
                  />
                ) : (
                  <>
                    <p className="text-[15px] font-semibold text-[#3D342E] leading-snug">
                      {currentTopic.questionEn}
                    </p>
                    <p className="text-xs text-[#9E8F84] mt-1.5">
                      {currentTopic.questionZh}
                    </p>
                  </>
                )}
              </div>

              {/* Persona Picker */}
              <div>
                <div className="text-xs text-[#9E8F84] mb-2 px-1">
                  选择今日伴学人设
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {PERSONAS.map((p) => {
                    const active = persona === p.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() => setPersona(p.id)}
                        className={`py-2.5 px-2 rounded-xl text-xs font-medium border transition ${
                          active
                            ? "border-[#E89872] bg-[#FFF5EE] text-[#BD6D49]"
                            : "border-[#EFE6DA] bg-white text-[#7D6D62] hover:bg-[#FAF5EE]"
                        }`}
                      >
                        {p.emoji} {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* User Input */}
              <div className="bg-white border border-[#F0E7DC] rounded-2xl p-4 shadow-[0_2px_10px_rgba(140,110,85,0.03)]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-[#6B5C52]">
                    你的回答（支持中英夹杂，别怕错）
                  </span>
                  {!customMode && (
                    <button
                      onClick={() => {
                        setUserAnswer(currentTopic.sampleAnswer);
                        showToast("已填入中英夹杂示例回答");
                      }}
                      className="text-xs text-[#D47F58] font-medium hover:underline"
                    >
                      填入示例
                    </button>
                  )}
                </div>

                <textarea
                  ref={answerInputRef}
                  rows={8}
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  placeholder={
                    customMode
                      ? "想到哪说到哪，不会的词直接写中文，比如：I like 刷手机 before sleep..."
                      : `示例：${currentTopic.sampleAnswer}`
                  }
                  className="w-full min-h-[196px] text-sm leading-relaxed bg-[#FBF7F2] border border-[#EFE6DA] rounded-xl p-3 text-[#3D342E] placeholder:text-[#B8AAA0] focus:outline-none focus:border-[#E89872] resize-y"
                />

                <div className="flex items-center justify-between mt-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleVoiceInput}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                        isListening
                          ? "bg-[#FFF2E8] text-[#D47F58] border border-[#F5DEC9]"
                          : "bg-[#F7EFE6] text-[#7D6D62] hover:bg-[#F0E4D7]"
                      }`}
                    >
                      {isListening ? (
                        <>
                          <MicOff className="w-3.5 h-3.5" />
                          <span>点击停止聆听</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-3.5 h-3.5" />
                          <span>语音输入</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setVoiceLang((prev) => (prev === "zh-CN" ? "en-US" : "zh-CN"))
                      }
                      className="px-2 py-1 rounded-full bg-[#FAF4EC] border border-[#EFE6DA] text-[11px] text-[#8E7F74] hover:text-[#D47F58] transition"
                      title="切换语音识别语言（中英混说 / 纯英文）"
                    >
                      {voiceLang === "zh-CN" ? "中英混说" : "纯英文"}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUserAnswer("")}
                    className="text-xs text-[#A89A8E] hover:text-[#6B5C52]"
                  >
                    清空
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-[#FFF2EE] border border-[#F5D0C5] px-3.5 py-2.5 text-xs text-[#B85840]">
                  {errorMsg}
                </div>
              )}

              {/* Primary CTA */}
              <button
                onClick={handleEvaluate}
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-[#E89872] hover:bg-[#DF8A62] disabled:opacity-70 text-white text-sm font-medium shadow-sm transition flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>{loading ? loadingStage : "一键诊断 & 爆改 7.5+"}</span>
              </button>
            </section>
          )}

          {/* TAB 2: DIAGNOSIS RESULT */}
          {activeTab === 2 && (
            <section className="space-y-3.5">
              {!result ? (
                <div className="bg-white border border-[#F0E7DC] rounded-2xl p-8 text-center">
                  <div className="text-3xl mb-2">🦆</div>
                  <p className="text-sm font-medium text-[#3D342E]">
                    还没有生成爆改结果哦
                  </p>
                  <p className="text-xs text-[#9E8F84] mt-1 mb-4">
                    先去“练习”页说两句，3 秒就能看到你的 7.5+ 升级版
                  </p>
                  <button
                    onClick={() => setActiveTab(1)}
                    className="px-4 py-2 rounded-full bg-[#E89872] text-white text-xs font-medium"
                  >
                    去练习一题
                  </button>
                </div>
              ) : (
                <>
                  {/* Score & Persona Feedback */}
                  <div className="border border-[#F0E7DC] rounded-2xl p-4 bg-gradient-to-br from-[#FFFDFB] to-[#FDF4EC]">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs text-[#9E8F84]">预估表现</div>
                        <div className="flex items-baseline gap-2 mt-0.5">
                          <span className="text-3xl font-bold text-[#3D342E]">
                            {result.overall_band.toFixed(1)}
                          </span>
                          <span className="text-xs text-[#D47F58] font-medium">
                            → 升级目标 7.5+
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                        <span className="px-2 py-1 rounded-lg bg-white border border-[#F0E6DA] text-[#7D6D62]">
                          词汇 {result.sub_scores.lr}
                        </span>
                        <span className="px-2 py-1 rounded-lg bg-white border border-[#F0E6DA] text-[#7D6D62]">
                          语法 {result.sub_scores.gra}
                        </span>
                        <span className="px-2 py-1 rounded-lg bg-white border border-[#F0E6DA] text-[#7D6D62]">
                          连贯 {result.sub_scores.cc}
                        </span>
                        <span className="px-2 py-1 rounded-lg bg-white border border-[#F0E6DA] text-[#7D6D62]">
                          地道 {result.sub_scores.naturalness}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-[#F2E6D9] text-xs text-[#6B5C52] leading-relaxed">
                      <span className="font-semibold text-[#C97650]">
                        {currentPersonaObj.emoji} {currentPersonaObj.label}：
                      </span>
                      {renderFeedbackText(result.persona_feedback)}
                    </div>
                  </div>

                  {/* Band Switch */}
                  <div className="flex gap-1.5 bg-[#F4ECE2] p-1 rounded-xl">
                    <button
                      onClick={() => setSelectedBand("6.5")}
                      className={`flex-1 py-2 rounded-lg text-xs font-medium transition ${
                        selectedBand === "6.5"
                          ? "bg-white text-[#D47F58] shadow-sm"
                          : "text-[#7D6D62]"
                      }`}
                    >
                      Band 6.5 稳妥版
                    </button>
                    <button
                      onClick={() => setSelectedBand("7.5")}
                      className={`flex-1 py-2 rounded-lg text-xs font-medium transition ${
                        selectedBand === "7.5"
                          ? "bg-white text-[#D47F58] shadow-sm"
                          : "text-[#7D6D62]"
                      }`}
                    >
                      Band 7.5+ 地道版
                    </button>
                  </div>

                  {/* Rewrite Card */}
                  <div className="bg-white border border-[#F0E7DC] rounded-2xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-[#D47F58]">
                        {selectedBand === "7.5"
                          ? "Band 7.5+ Native 升级版"
                          : "Band 6.5 稳妥流利版"}
                      </span>
                      <button
                        onClick={() =>
                          handleSpeak(
                            selectedBand === "7.5"
                              ? result.rewrites.band_75
                              : result.rewrites.band_65
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs text-[#9E8F84] hover:text-[#D47F58] transition"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>英音朗读</span>
                      </button>
                    </div>
                    <p className="text-sm leading-relaxed text-[#3D342E]">
                      {renderHighlightedText(
                        selectedBand === "7.5"
                          ? result.rewrites.band_75
                          : result.rewrites.band_65
                      )}
                    </p>
                  </div>

                  {/* Extractable Flashcards */}
                  <div className="bg-white border border-[#F0E7DC] rounded-2xl p-3.5">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs font-medium text-[#7D6D62]">
                        一键收入专属闪卡
                      </span>
                      <button
                        onClick={() => setActiveTab(3)}
                        className="text-xs text-[#D47F58] hover:underline"
                      >
                        去复习 & 战报 →
                      </button>
                    </div>
                    <div className="space-y-2">
                      {result.flashcards.map((fc, idx) => {
                        const saved = isSaved(fc.phrase);
                        return (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-2 bg-[#FBF7F2] px-3 py-2.5 rounded-xl"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#3D342E] truncate">
                                {fc.phrase}
                              </div>
                              <div className="text-[11px] text-[#9E8F84] truncate">
                                {fc.meaning_zh}（替：{fc.replaces}）
                              </div>
                            </div>
                            <button
                              onClick={() => handleCollectCard(fc)}
                              className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                                saved
                                  ? "bg-[#EDF5EE] text-[#4C7A56]"
                                  : "bg-[#FFF4EC] text-[#D47F58] border border-[#F5DEC9] hover:bg-[#FEE9DA]"
                              }`}
                            >
                              {saved ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>已收藏</span>
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus className="w-3.5 h-3.5" />
                                  <span>闪卡</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </section>
          )}

          {/* TAB 3: FLASHCARDS & POSTER */}
          {activeTab === 3 && (
            <section className="space-y-4">
              {/* Flashcard Deck */}
              <div>
                <div className="flex items-center justify-between px-1 mb-2">
                  <span className="text-xs font-medium text-[#7D6D62]">
                    专属闪卡复习（轻触翻转）
                  </span>
                  {flashcards.length > 0 && (
                    <span className="text-xs text-[#9E8F84]">
                      {cardIdx + 1} / {flashcards.length}
                    </span>
                  )}
                </div>

                {activeFlashcard ? (
                  <>
                    <div
                      onClick={() => setFlipped(!flipped)}
                      className={`flip-card cursor-pointer h-44 w-full ${
                        flipped ? "flipped" : ""
                      }`}
                    >
                      <div className="flip-inner relative w-full h-full">
                        {/* Front */}
                        <div className="flip-face absolute inset-0 bg-[#FFFDFB] border border-[#F0E7DC] rounded-2xl p-5 flex flex-col items-center justify-center text-center shadow-[0_2px_10px_rgba(140,110,85,0.03)]">
                          <span className="text-[11px] text-[#C2724E] bg-[#FFF4EC] px-2.5 py-0.5 rounded-full mb-2.5">
                            替换 “{activeFlashcard.replaces}”
                          </span>
                          <div className="text-xl font-bold text-[#3D342E]">
                            {activeFlashcard.phrase}
                          </div>
                          <div className="text-xs text-[#9E8F84] mt-1.5">
                            {activeFlashcard.meaning_zh}
                          </div>
                          <div className="text-[11px] text-[#B5A79B] mt-3 inline-flex items-center gap-1">
                            <RotateCcw className="w-3 h-3" />
                            <span>点击翻转看地道例句</span>
                          </div>
                        </div>

                        {/* Back: Soft Light Warm Apricot */}
                        <div className="flip-face flip-back absolute inset-0 rounded-2xl p-5 flex flex-col justify-center bg-gradient-to-br from-[#FBF1E6] to-[#F5E4D3] border border-[#ECD6BF] text-[#3D342E]">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-semibold text-[#C2724E]">
                              ✨ 地道例句
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSpeak(activeFlashcard.example_en);
                              }}
                              className="inline-flex items-center gap-1 text-xs text-[#9C6648] hover:text-[#3D342E]"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>朗读</span>
                            </button>
                          </div>
                          <p className="text-sm font-medium leading-relaxed text-[#3D342E]">
                            {activeFlashcard.example_en}
                          </p>
                          <p className="text-xs text-[#8A796D] mt-2">
                            {activeFlashcard.example_zh}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Controls */}
                    <div className="flex items-center justify-between gap-2 mt-2.5">
                      <button
                        onClick={() => {
                          setFlipped(false);
                          setCardIdx(
                            (cardIdx - 1 + flashcards.length) % flashcards.length
                          );
                        }}
                        className="p-2 rounded-xl bg-white border border-[#EFE6DA] text-[#7D6D62] hover:bg-[#FAF5EE]"
                        aria-label="上一张"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() =>
                          handleToggleMastered(activeFlashcard.id, false)
                        }
                        className="flex-1 py-2 rounded-xl bg-[#F6EFE6] text-[#857569] text-xs font-medium hover:bg-[#EFE4D7]"
                      >
                        😅 还有点生
                      </button>
                      <button
                        onClick={() =>
                          handleToggleMastered(activeFlashcard.id, true)
                        }
                        className={`flex-1 py-2 rounded-xl text-xs font-medium ${
                          activeFlashcard.mastered
                            ? "bg-[#DCEEE0] text-[#3B6B46]"
                            : "bg-[#EDF5EE] text-[#4C7A56] hover:bg-[#E1EFE3]"
                        }`}
                      >
                        ✅ {activeFlashcard.mastered ? "已掌握" : "记住啦"}
                      </button>

                      <button
                        onClick={() => handleDeleteCard(activeFlashcard.id)}
                        className="p-2 rounded-xl bg-white border border-[#EFE6DA] text-[#A89A8E] hover:text-[#C8644B]"
                        aria-label="删除闪卡"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => {
                          setFlipped(false);
                          setCardIdx((cardIdx + 1) % flashcards.length);
                        }}
                        className="p-2 rounded-xl bg-white border border-[#EFE6DA] text-[#7D6D62] hover:bg-[#FAF5EE]"
                        aria-label="下一张"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="bg-white border border-[#F0E7DC] rounded-2xl p-6 text-center">
                    <p className="text-xs text-[#8E7F74]">
                      闪卡本还是空的，去“练习”爆改一题后点击「+ 闪卡」收藏你的专属表达吧~
                    </p>
                  </div>
                )}
              </div>

              {/* Shareable Warm Study Poster */}
              <div>
                <div
                  ref={posterRef}
                  className="rounded-2xl p-5 bg-gradient-to-br from-[#FAF0E6] via-[#FDF7F0] to-[#F7E9DA] border border-[#EFE0CE]"
                >
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-[11px] font-semibold tracking-wider text-[#B87250]">
                      🦆 WARMDUCK · 暖鸭打卡
                    </span>
                    <span className="text-[11px] text-[#9E8F84]">
                      Practice #{practiceCount}
                    </span>
                  </div>
                  <div className="text-base font-bold text-[#3D342E] leading-snug">
                    {result
                      ? `今天把一段 ${result.overall_band.toFixed(1)} 分回答爆改到了 7.5+`
                      : "今天也在温柔推进我的雅思口语"}
                  </div>

                  {posterPhrases.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {posterPhrases.map((p, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-lg bg-white/85 text-[#A86240] text-xs font-medium"
                        >
                          {p}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 pt-3 border-t border-[#ECE0D1] flex items-center justify-between text-[11px] text-[#8A796D]">
                    <span>
                      “{result?.share_quote || "少背词典，多改自己的话"}”
                    </span>
                    <span>已攒 {flashcards.length} 张闪卡</span>
                  </div>
                </div>

                <button
                  onClick={handleDownloadPoster}
                  className="mt-2.5 w-full py-2.5 rounded-xl bg-[#E89872] hover:bg-[#DF8A62] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>保存高清打卡战报图</span>
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Feedback Modal */}
        {feedbackOpen && (
          <div
            className="fixed inset-0 z-50 bg-[#3D342E]/25 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setFeedbackOpen(false)}
          >
            <div
              className="w-full max-w-[360px] bg-[#FCF9F5] border border-[#EDE3D7] rounded-2xl p-5 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-2.5">
                <h2 className="text-sm font-semibold text-[#3D342E]">
                  🦆 给 WarmDuck 提建议 / 吐槽
                </h2>
                <button
                  onClick={() => setFeedbackOpen(false)}
                  className="text-[#9E8F84] hover:text-[#3D342E]"
                  aria-label="关闭"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[#8E7F74] leading-relaxed mb-3">
                哪里不好用、想加什么新功能（比如美音切换、历史记录、更多真题），直接告诉我！
              </p>

              {FEEDBACK_URL && (
                <a
                  href={FEEDBACK_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="mb-3 w-full py-2.5 px-3 rounded-xl bg-[#FFF4EC] border border-[#F5DEC9] text-[#C2724E] text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-[#FEEAD9] transition"
                >
                  <span>打开飞书/问卷表单填写</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              <textarea
                rows={3}
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder="在这里直接写下你的想法..."
                className="w-full text-xs leading-relaxed bg-white border border-[#EFE6DA] rounded-xl p-2.5 text-[#3D342E] focus:outline-none focus:border-[#E89872] resize-none"
              />
              <input
                type="text"
                value={feedbackContact}
                onChange={(e) => setFeedbackContact(e.target.value)}
                placeholder="选填：微信 / 邮箱（新功能上线第一时间通知你）"
                className="mt-2 w-full text-xs bg-white border border-[#EFE6DA] rounded-xl px-2.5 py-2 text-[#3D342E] focus:outline-none focus:border-[#E89872]"
              />
              <button
                onClick={handleSubmitFeedback}
                disabled={feedbackSubmitting}
                className="mt-3 w-full py-2.5 rounded-xl bg-[#E89872] hover:bg-[#DF8A62] disabled:opacity-60 text-white text-xs font-medium transition"
              >
                {feedbackSubmitting ? "正在发送..." : "提交反馈"}
              </button>
            </div>
          </div>
        )}

        {/* Toast */}
        {toastMsg && (
          <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 max-w-[90vw] sm:max-w-[380px] px-4 py-2.5 rounded-2xl bg-[#6E5D52] text-[#FCF9F5] text-xs leading-relaxed text-center shadow-lg">
            {toastMsg}
          </div>
        )}

        {/* Bottom Navigation */}
        <nav className="mt-6 pt-3 border-t border-[#F2E9DF] grid grid-cols-3 text-center text-xs">
          <button
            onClick={() => setActiveTab(1)}
            className={`py-1.5 rounded-xl transition ${
              activeTab === 1
                ? "font-semibold text-[#D47F58] bg-[#FFF4EC]"
                : "text-[#9E8F84] hover:text-[#3D342E]"
            }`}
          >
            练习
          </button>
          <button
            onClick={() => setActiveTab(2)}
            className={`py-1.5 rounded-xl transition ${
              activeTab === 2
                ? "font-semibold text-[#D47F58] bg-[#FFF4EC]"
                : "text-[#9E8F84] hover:text-[#3D342E]"
            }`}
          >
            爆改结果
          </button>
          <button
            onClick={() => setActiveTab(3)}
            className={`py-1.5 rounded-xl transition ${
              activeTab === 3
                ? "font-semibold text-[#D47F58] bg-[#FFF4EC]"
                : "text-[#9E8F84] hover:text-[#3D342E]"
            }`}
          >
            闪卡 & 战报
          </button>
        </nav>
      </div>
    </main>
  );
}
