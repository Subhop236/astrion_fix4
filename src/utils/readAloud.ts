import type { EvidenceResult, Language } from '../types';

/** BCP 47 language tag for the Web Speech API. */
export function speechLang(language: Language): string {
  return language === 'hi' ? 'hi-IN' : 'en-IN';
}

/** Web Speech synthesis is optional browser functionality; never assume it exists. */
export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    window.speechSynthesis !== null &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

/**
 * Plain-text read-aloud script for an Evidence result.
 * Reads exactly what is on screen — question, classification, conclusion and
 * explanation paragraphs — and never introduces new claims or numbers.
 */
export function buildReadAloudText(
  result: Pick<EvidenceResult, 'question' | 'conclusion' | 'explanation'>,
  classificationLabel: string,
  language: Language,
): string {
  const parts = [
    result.question,
    `${classificationLabel}.`,
    result.conclusion.statement,
    ...result.explanation,
  ];
  return parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(language === 'hi' ? ' ' : ' ');
}
