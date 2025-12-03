import { useState, useEffect, useRef } from "react";

type VoiceState = "idle" | "listening" | "processing";

interface VoiceButtonProps {
  onResult: (transcript: string) => void;
  disabled?: boolean;
}

// Web Speech API types
interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition: new () => SpeechRecognitionInstance;
  }
}

export function VoiceButton({ onResult, disabled }: VoiceButtonProps) {
  const [state, setState] = useState<VoiceState>("idle");
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    // Check for browser support
    const SpeechRecognitionClass =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognitionClass) {
      const recognition = new SpeechRecognitionClass();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        const results = event.results;
        let transcript = "";
        for (let i = 0; i < results.length; i++) {
          transcript += results[i][0].transcript;
        }

        if (results[0].isFinal) {
          onResult(transcript);
          setState("idle");
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        console.error("Speech recognition error:", event.error);
        setState("idle");
      };

      recognition.onend = () => {
        setState("idle");
      };

      recognitionRef.current = recognition;
    }

    return () => {
      recognitionRef.current?.abort();
    };
  }, [onResult]);

  const toggleListening = () => {
    if (!recognitionRef.current || disabled) return;

    if (state === "idle") {
      recognitionRef.current.start();
      setState("listening");
    } else {
      recognitionRef.current.stop();
      setState("idle");
    }
  };

  const isSupported = !!recognitionRef.current;

  return (
    <button
      type="button"
      onClick={toggleListening}
      disabled={disabled || !isSupported}
      className={`
        relative w-11 h-11 rounded-full flex items-center justify-center
        transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2
        ${
          state === "listening"
            ? "bg-red-100 text-red-600 focus:ring-red-500"
            : "bg-gray-100 text-gray-600 hover:bg-gray-200 focus:ring-gray-500"
        }
        ${disabled || !isSupported ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
      `}
      title={
        !isSupported
          ? "Voice input not supported in this browser"
          : state === "listening"
            ? "Stop listening"
            : "Start voice input"
      }
    >
      {/* Pulse animation when listening */}
      {state === "listening" && (
        <span className="absolute inset-0 rounded-full bg-red-400 opacity-75 animate-ping" />
      )}

      {/* Microphone icon */}
      <svg
        className="w-5 h-5 relative z-10"
        fill="currentColor"
        viewBox="0 0 24 24"
      >
        <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
        <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
      </svg>
    </button>
  );
}
