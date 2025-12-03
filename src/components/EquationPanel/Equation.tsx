import { useEffect, useRef, useState } from "react";
import katex from "katex";

interface EquationProps {
  number: number;
  latex: string;
  label?: string | null;
}

export function Equation({ number, latex, label }: EquationProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    try {
      katex.render(latex, containerRef.current, {
        displayMode: true,
        throwOnError: false,
        strict: false,
        trust: true,
        macros: {
          "\\pd": "\\partial",
          "\\dd": "\\mathrm{d}",
          "\\kb": "k_B",
          "\\hbar": "\\hslash",
          "\\implies": "\\Rightarrow",
          "\\therefore": "\\therefore",
          "\\avg": "\\langle #1 \\rangle",
        },
      });
      setError(null);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      setError(errorMessage);
      if (containerRef.current) {
        containerRef.current.textContent = latex;
      }
    }
  }, [latex]);

  return (
    <div className="group flex items-center gap-4 py-2">
      {/* Equation */}
      <div
        ref={containerRef}
        className={`flex-1 overflow-x-auto ${error ? "text-red-600" : ""}`}
        style={{ fontSize: "1.1rem" }}
      />

      {/* Equation number - right aligned like academic papers */}
      <span className="text-gray-400 text-sm font-normal shrink-0 tabular-nums">
        ({number})
      </span>

      {/* Copy on hover */}
      <button
        onClick={() => navigator.clipboard.writeText(latex)}
        className="p-1 text-gray-300 hover:text-gray-500 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
        title="Copy LaTeX"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      </button>
    </div>
  );
}
