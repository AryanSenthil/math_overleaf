import { useEffect, useRef } from "react";
import { EquationList } from "./EquationList";
import type { Equation, Variable } from "../../types";

interface EquationPanelProps {
  equations: Equation[];
  variables: Variable[];
  onClearEquations?: () => void;
}

export function EquationPanel({
  equations,
  onClearEquations,
}: EquationPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const prevLengthRef = useRef(equations.length);

  // Auto-scroll to new equations
  useEffect(() => {
    if (equations.length > prevLengthRef.current && scrollRef.current) {
      setTimeout(() => {
        scrollRef.current?.scrollTo({
          top: scrollRef.current.scrollHeight,
          behavior: "smooth",
        });
      }, 50);
    }
    prevLengthRef.current = equations.length;
  }, [equations.length]);

  return (
    <div className="h-full flex flex-col overflow-hidden bg-white">
      {/* Clean minimal header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-gray-100 flex-shrink-0">
        <span className="text-xs uppercase tracking-wider text-gray-400 font-medium">
          Derivation
        </span>
        {equations.length > 0 && onClearEquations && (
          <button
            onClick={onClearEquations}
            className="text-xs text-gray-300 hover:text-gray-500 transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      {/* Equations - clean PDF style */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto overflow-x-auto px-6 py-4"
      >
        <EquationList equations={equations} />
      </div>
    </div>
  );
}
