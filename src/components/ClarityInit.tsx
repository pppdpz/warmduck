"use client";

import { useEffect } from "react";

interface ClarityInitProps {
  projectId: string;
}

export function ClarityInit({ projectId }: ClarityInitProps) {
  useEffect(() => {
    const id = projectId.trim();
    if (!id || typeof window === "undefined") return;
    if (document.getElementById("ms-clarity-loader")) return;

    const w = window as unknown as {
      clarity?: ((...args: unknown[]) => void) & { q?: unknown[][] };
    };
    w.clarity =
      w.clarity ||
      function (...args: unknown[]) {
        (w.clarity!.q = w.clarity!.q || []).push(args);
      };

    const script = document.createElement("script");
    script.id = "ms-clarity-loader";
    script.async = true;
    script.src = `https://www.clarity.ms/tag/${encodeURIComponent(id)}`;
    document.head.appendChild(script);
  }, [projectId]);

  return null;
}
