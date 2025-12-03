import { useEffect, useRef } from "react";
import katex from "katex";

interface MessageProps {
  role: "user" | "assistant";
  content: string;
  hasImage?: boolean;
  hasFile?: boolean;
  showRegenerate?: boolean;
  onRegenerate?: () => void;
  isStreaming?: boolean;
}

// Store LaTeX expressions separately to avoid HTML escaping issues
const latexStore: Map<string, string> = new Map();
let latexCounter = 0;

export function Message({ role, content, hasImage, hasFile, showRegenerate, onRegenerate, isStreaming }: MessageProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const isUser = role === "user";

  useEffect(() => {
    if (!contentRef.current) return;

    // Clear previous store entries for this render
    latexStore.clear();
    latexCounter = 0;

    // Parse and render content with LaTeX placeholders
    const html = renderContentWithLatex(content);
    contentRef.current.innerHTML = html;

    // Render all LaTeX elements using stored expressions
    const latexElements = contentRef.current.querySelectorAll("[data-latex-id]");
    latexElements.forEach((el) => {
      const id = el.getAttribute("data-latex-id");
      const isBlock = el.classList.contains("latex-block");
      const latex = id ? latexStore.get(id) : null;

      if (latex) {
        try {
          // Strip \tag{} from chat display - numbers show in equation panel only
          const cleanLatex = latex.replace(/\\tag\{[^}]*\}/g, '').trim();
          katex.render(cleanLatex, el as HTMLElement, {
            displayMode: isBlock,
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
        } catch {
          // On error, show the raw LaTeX
          el.textContent = latex;
        }
      }
    });
  }, [content]);

  return (
    <div className="mb-3">
      <div
        className={`
          w-full rounded-lg
          ${isUser
            ? "bg-blue-50 text-gray-800 px-4 py-2"
            : "text-gray-800 px-2 py-2"
          }
        `}
      >
        {/* Attachment indicators */}
        {(hasImage || hasFile) && (
          <div className="flex gap-2 mb-1 text-xs text-gray-500">
            {hasImage && (
              <span className="flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                Image
              </span>
            )}
            {hasFile && (
              <span className="flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                File
              </span>
            )}
          </div>
        )}

        {/* Message content */}
        <div
          ref={contentRef}
          className="message-content break-words leading-relaxed text-[15px]"
        />

        {/* Regenerate button for last assistant message */}
        {showRegenerate && (
          <div className="mt-2 flex justify-start">
            <button
              onClick={onRegenerate}
              disabled={isStreaming}
              className="flex items-center gap-1.5 px-2 py-1 text-xs text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title="Regenerate response"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Regenerate
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function renderContentWithLatex(content: string): string {
  // Extract and store LaTeX before any HTML processing
  // This preserves special characters like <, >, &, etc.

  let processed = content;

  // Extract display math \[...\] first
  processed = processed.replace(/\\\[([\s\S]+?)\\\]/g, (_, latex) => {
    const id = `latex-${latexCounter++}`;
    latexStore.set(id, latex.trim());
    return `%%LATEX_BLOCK_${id}%%`;
  });

  // Extract display math $$...$$
  processed = processed.replace(/\$\$([\s\S]+?)\$\$/g, (_, latex) => {
    const id = `latex-${latexCounter++}`;
    latexStore.set(id, latex.trim());
    return `%%LATEX_BLOCK_${id}%%`;
  });

  // Extract inline math \(...\)
  processed = processed.replace(/\\\(([\s\S]+?)\\\)/g, (_, latex) => {
    const id = `latex-${latexCounter++}`;
    latexStore.set(id, latex.trim());
    return `%%LATEX_INLINE_${id}%%`;
  });

  // Extract inline math $...$ (non-greedy, single line)
  processed = processed.replace(/\$([^\$\n]+?)\$/g, (_, latex) => {
    const id = `latex-${latexCounter++}`;
    latexStore.set(id, latex.trim());
    return `%%LATEX_INLINE_${id}%%`;
  });

  // Now escape HTML on the remaining text
  processed = escapeHtml(processed);

  // Convert markdown bold **text** to <strong> (allow multiline with [\s\S])
  processed = processed.replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>');

  // Convert markdown italic *text* to <em> (single asterisks, not part of bold)
  processed = processed.replace(/(?<!\*)\*(?!\*)([^*]+?)\*(?!\*)/g, '<em>$1</em>');

  // Replace placeholders with actual elements
  processed = processed.replace(/%%LATEX_BLOCK_(latex-\d+)%%/g, (_, id) => {
    return `<div class="latex-block my-3 py-2 overflow-x-auto text-center" data-latex-id="${id}"></div>`;
  });

  processed = processed.replace(/%%LATEX_INLINE_(latex-\d+)%%/g, (_, id) => {
    return `<span class="latex-inline" data-latex-id="${id}"></span>`;
  });

  // Convert double newlines to paragraph breaks
  processed = processed.replace(/\n\n+/g, '</p><p class="mt-2">');

  // Convert single newlines to <br>
  processed = processed.replace(/\n/g, "<br>");

  // Wrap in paragraph
  processed = `<p>${processed}</p>`;

  return processed;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
