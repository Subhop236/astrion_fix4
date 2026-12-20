import { useCallback, useEffect, useRef, useState } from 'react';
import { isSpeechSupported } from '../utils/readAloud';

/**
 * Wrapper around the browser Web Speech API with graceful fallback.
 * Stops any active utterance on unmount; callers should also call `stop`
 * when the spoken content changes.
 */
export function useReadAloud() {
  const [supported] = useState(() => isSpeechSupported());
  const [speaking, setSpeaking] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const stop = useCallback(() => {
    utteranceRef.current = null;
    setSpeaking(false);
    if (supported) window.speechSynthesis.cancel();
  }, [supported]);

  const speak = useCallback(
    (text: string, lang: string) => {
      if (!supported || !text.trim()) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.rate = lang.toLowerCase().startsWith('hi') ? 0.9 : 0.98;
      const finish = () => {
        if (utteranceRef.current === utterance) {
          utteranceRef.current = null;
          setSpeaking(false);
        }
      };
      utterance.onend = finish;
      utterance.onerror = finish;
      utteranceRef.current = utterance;
      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    },
    [supported],
  );

  useEffect(() => {
    return () => {
      if (isSpeechSupported()) window.speechSynthesis.cancel();
    };
  }, []);

  return { supported, speaking, speak, stop };
}
