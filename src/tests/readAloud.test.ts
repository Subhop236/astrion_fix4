import { afterEach, describe, expect, it } from 'vitest';
import { buildReadAloudText, isSpeechSupported, speechLang } from '../utils/readAloud';

const originalSynth = Object.getOwnPropertyDescriptor(window, 'speechSynthesis');
const originalUtterance = Object.getOwnPropertyDescriptor(window, 'SpeechSynthesisUtterance');

function restoreSpeechGlobals() {
  if (originalSynth) Object.defineProperty(window, 'speechSynthesis', originalSynth);
  else Reflect.deleteProperty(window, 'speechSynthesis');
  if (originalUtterance) Object.defineProperty(window, 'SpeechSynthesisUtterance', originalUtterance);
  else Reflect.deleteProperty(window, 'SpeechSynthesisUtterance');
}

afterEach(restoreSpeechGlobals);

describe('read-aloud helpers', () => {
  it('reads only the displayed question, classification, conclusion and explanation', () => {
    const text = buildReadAloudText(
      {
        question: 'Is my city getting warmer?',
        conclusion: { classification: 'supported', statement: 'The selected years show a warming trend.' },
        explanation: ['First paragraph.', 'Second paragraph.'],
      },
      'Supported by the selected evidence',
      'en',
    );
    expect(text).toBe(
      'Is my city getting warmer? Supported by the selected evidence. The selected years show a warming trend. First paragraph. Second paragraph.',
    );
  });

  it('keeps Hindi text intact and omits blank fragments', () => {
    const text = buildReadAloudText(
      {
        question: 'क्या मेरा शहर गर्म हो रहा है?',
        conclusion: { classification: 'supported', statement: 'चयनित वर्ष गर्माहट दिखाते हैं।' },
        explanation: ['  ', 'पहला अनुच्छेद।'],
      },
      'चयनित साक्ष्यों से समर्थित',
      'hi',
    );
    expect(text).toBe('क्या मेरा शहर गर्म हो रहा है? चयनित साक्ष्यों से समर्थित. चयनित वर्ष गर्माहट दिखाते हैं। पहला अनुच्छेद।');
  });

  it('maps languages to BCP 47 speech tags', () => {
    expect(speechLang('en')).toBe('en-IN');
    expect(speechLang('hi')).toBe('hi-IN');
  });

  it('reports Web Speech availability and degrades when it is absent', () => {
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: undefined });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: undefined });
    expect(isSpeechSupported()).toBe(false);

    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: () => {}, cancel: () => {} } });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: class {
        text: string;
        lang = '';
        constructor(text: string) {
          this.text = text;
        }
      },
    });
    expect(isSpeechSupported()).toBe(true);
  });
});
