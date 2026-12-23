import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export function useSpeech(onTranscript: (text: string) => void) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const win = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : {};
  const RecognitionCtor =
    (win.SpeechRecognition as (new () => SpeechRecognitionLike) | undefined) ??
    (win.webkitSpeechRecognition as (new () => SpeechRecognitionLike) | undefined);

  const sttSupported = Boolean(RecognitionCtor);
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      recognitionRef.current?.stop();
      if (ttsSupported) window.speechSynthesis.cancel();
    };
  }, [ttsSupported]);

  const startListening = useCallback(() => {
    setSpeechNotice(null);
    if (!RecognitionCtor) {
      setSpeechNotice('Speech recognition is not supported in this browser. Text chat remains fully available.');
      return;
    }

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? '';
        if (transcript.trim()) {
          onTranscript(transcript.trim());
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed') {
          setSpeechNotice('Microphone permission was denied. Please use text input or allow microphone access.');
        } else if (event.error !== 'aborted') {
          setSpeechNotice(`Voice input unavailable (${event.error}). Text chat remains active.`);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();

      // Safety timeout so user is never stuck waiting
      timeoutRef.current = window.setTimeout(() => {
        recognition.stop();
        setIsListening(false);
      }, 12000);
    } catch {
      setIsListening(false);
      setSpeechNotice('Could not start voice input. Please use text chat.');
    }
  }, [RecognitionCtor, onTranscript]);

  const stopListening = useCallback(() => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    recognitionRef.current?.stop();
    setIsListening(false);
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!voiceOutputEnabled || !ttsSupported) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.0;
        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
      } catch {
        setIsSpeaking(false);
      }
    },
    [ttsSupported, voiceOutputEnabled]
  );

  const stopSpeaking = useCallback(() => {
    if (ttsSupported) window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, [ttsSupported]);

  return {
    sttSupported,
    ttsSupported,
    isListening,
    isSpeaking,
    voiceOutputEnabled,
    setVoiceOutputEnabled,
    speechNotice,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  };
}
