import { useRef, useEffect, useState } from "react";
import katex from "katex";
import type { Variable } from "../../types";

interface VariableSidebarProps {
  variables: Variable[];
}

export function VariableSidebar({ variables }: VariableSidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <div className="variable-sidebar border-t border-gray-100 bg-gradient-to-b from-blue-50 to-gray-50">
      {/* Header */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center">
            <svg className="w-3.5 h-3.5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
            </svg>
          </div>
          <span className="text-sm font-semibold text-gray-700">
            Stored Variables
          </span>
          <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
            {variables.length}
          </span>
        </div>
        <svg
          className={`w-4 h-4 text-gray-400 transition-transform ${isCollapsed ? "" : "rotate-180"}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Variables list */}
      {!isCollapsed && (
        <div className="px-4 pb-4 space-y-2 max-h-48 overflow-y-auto">
          {variables.map((v) => (
            <VariableItem key={v.id} variable={v} />
          ))}
        </div>
      )}
    </div>
  );
}

function VariableItem({ variable }: { variable: Variable }) {
  const symbolRef = useRef<HTMLSpanElement>(null);
  const exprRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    // Render the symbol
    if (symbolRef.current) {
      try {
        katex.render(variable.symbol, symbolRef.current, {
          displayMode: false,
          throwOnError: false,
        });
      } catch {
        symbolRef.current.textContent = variable.symbol;
      }
    }

    // Render the expression
    if (exprRef.current) {
      try {
        katex.render(variable.expression, exprRef.current, {
          displayMode: false,
          throwOnError: false,
          macros: {
            "\\pd": "\\partial",
            "\\dd": "\\mathrm{d}",
            "\\kb": "k_B",
            "\\hbar": "\\hslash",
          },
        });
      } catch {
        exprRef.current.textContent = variable.expression;
      }
    }
  }, [variable.symbol, variable.expression]);

  return (
    <div className="flex items-center gap-3 p-2 bg-white rounded-lg border border-gray-100 hover:border-blue-200 transition-colors group">
      {/* Symbol with rendered LaTeX */}
      <div className="flex items-center justify-center min-w-[2.5rem] h-8 bg-blue-50 rounded-md px-2">
        <span ref={symbolRef} className="text-blue-700 font-medium" />
      </div>

      {/* Variable name */}
      <div className="flex-shrink-0">
        <span className="text-xs text-gray-500 font-medium">{variable.name}</span>
      </div>

      {/* Equals sign */}
      <span className="text-gray-300">=</span>

      {/* Expression - properly rendered */}
      <div className="flex-1 overflow-x-auto">
        <span ref={exprRef} className="text-gray-700" style={{ fontSize: "0.9rem" }} />
      </div>

      {/* Copy button */}
      <button
        onClick={() => navigator.clipboard.writeText(`${variable.symbol} = ${variable.expression}`)}
        className="opacity-0 group-hover:opacity-100 p-1 text-gray-300 hover:text-gray-600 transition-opacity"
        title="Copy"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      </button>
    </div>
  );
}
