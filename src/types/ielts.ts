export type PersonaId = "gentle" | "roast" | "examiner";

export interface PersonaOption {
  id: PersonaId;
  label: string;
  emoji: string;
  promptRole: string;
}

export interface IeltsTopic {
  id: string;
  part: "Part 1" | "Part 2" | "Part 3";
  tag: string;
  questionEn: string;
  questionZh: string;
  sampleAnswer: string;
}

export interface FlashcardItem {
  phrase: string;
  replaces: string;
  meaning_zh: string;
  example_en: string;
  example_zh: string;
}

export interface StoredFlashcard extends FlashcardItem {
  id: string;
  mastered: boolean;
  createdAt: number;
}

export interface EvaluationResult {
  overall_band: number;
  sub_scores: {
    lr: number;
    gra: number;
    cc: number;
    naturalness: number;
  };
  persona_feedback: string;
  rewrites: {
    band_65: string;
    band_75: string;
  };
  flashcards: FlashcardItem[];
  share_quote: string;
  isDemo?: boolean;
}
