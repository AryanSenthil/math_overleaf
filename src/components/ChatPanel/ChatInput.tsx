import { useState, useRef, useCallback, useEffect } from "react";
import { VoiceButton } from "./VoiceButton";
import type { Attachment } from "../../types";

interface ChatInputProps {
  onSend: (message: string, attachments: Attachment[]) => Promise<void>;
  isStreaming: boolean;
  currentSessionId: string | null;
}

export function ChatInput({ onSend, isStreaming, currentSessionId }: ChatInputProps) {
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Global paste handler for screenshots - saves to file first for reliability
  useEffect(() => {
    const handleGlobalPaste = async (e: ClipboardEvent) => {
      // Clear any previous paste errors
      setPasteError(null);

      const items = e.clipboardData?.items;
      if (!items) return;

      let foundImage = false;

      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          foundImage = true;
          e.preventDefault();
          e.stopPropagation();

          const blob = item.getAsFile();
          if (!blob) {
            setPasteError("Failed to read image from clipboard");
            continue;
          }

          // Check file size - limit to 10MB
          if (blob.size > 10 * 1024 * 1024) {
            setPasteError("Image too large (max 10MB)");
            continue;
          }

          try {
            const base64 = await blobToBase64(blob);
            if (!base64 || base64.length === 0) {
              setPasteError("Failed to convert image");
              continue;
            }

            // Save to file first, then read back - this fixes the screenshot issue
            const saveResponse = await fetch("/api/upload/save-image", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                base64,
                mimeType: item.type,
                filename: `screenshot-${Date.now()}.png`,
              }),
            });

            if (!saveResponse.ok) {
              throw new Error("Failed to save image");
            }

            const { filePath } = await saveResponse.json();

            // Now read the file back as base64
            const readResponse = await fetch(`/api/upload/read-image?path=${encodeURIComponent(filePath)}`);
            if (!readResponse.ok) {
              throw new Error("Failed to read saved image");
            }

            const { base64: savedBase64, mimeType: savedMimeType } = await readResponse.json();

            setAttachments((prev) => [
              ...prev,
              {
                type: "image",
                data: savedBase64,
                mimeType: savedMimeType || item.type,
                name: `screenshot-${Date.now()}.png`,
              },
            ]);
          } catch (err) {
            console.error("Paste error:", err);
            setPasteError("Failed to process pasted image");
          }
        }
      }

      // If we found an image but couldn't process it, the error is already set
      if (!foundImage && e.clipboardData?.types.includes("text/plain")) {
        // Let text paste through normally
        return;
      }
    };

    document.addEventListener("paste", handleGlobalPaste, { capture: true });
    return () => document.removeEventListener("paste", handleGlobalPaste, { capture: true });
  }, []);

  // Handle drag and drop
  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    await processFiles(files);
  }, [currentSessionId]);

  // Handle file input change
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) await processFiles(files);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Process uploaded files
  const processFiles = async (files: FileList) => {
    for (const file of Array.from(files)) {
      if (file.type === "application/pdf") {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("sessionId", currentSessionId || "");
        formData.append("userId", "default-user");

        try {
          const response = await fetch("/api/upload", {
            method: "POST",
            body: formData,
          });
          const { fileId, openaiFileId, filename } = await response.json();

          setAttachments((prev) => [
            ...prev,
            {
              type: "file",
              fileId,
              openaiFileId,
              name: filename,
            },
          ]);
        } catch (err) {
          console.error("Failed to upload PDF:", err);
        }
      } else if (file.type.startsWith("image/")) {
        const base64 = await blobToBase64(file);
        setAttachments((prev) => [
          ...prev,
          {
            type: "image",
            data: base64,
            mimeType: file.type,
            name: file.name,
          },
        ]);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && attachments.length === 0) || isStreaming) return;

    await onSend(input, attachments);
    setInput("");
    setAttachments([]);
  };

  const handleVoiceResult = (transcript: string) => {
    setInput((prev) => prev + (prev ? " " : "") + transcript);
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <form
      onSubmit={handleSubmit}
      onDragEnter={handleDragEnter}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`border-t border-gray-100 px-3 py-2 bg-white ${isDragging ? "ring-2 ring-blue-400 ring-inset bg-blue-50" : ""}`}
    >
      {/* Drag overlay */}
      {isDragging && (
        <div className="absolute inset-0 flex items-center justify-center bg-blue-50 bg-opacity-90 z-10 pointer-events-none">
          <p className="text-blue-600 font-medium">Drop files here</p>
        </div>
      )}

      {/* Paste error message */}
      {pasteError && (
        <div className="mb-3 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600 flex items-center gap-2">
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{pasteError}</span>
          <button
            onClick={() => setPasteError(null)}
            className="ml-auto text-red-400 hover:text-red-600"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Attachment previews */}
      {attachments.length > 0 && (
        <div className="flex gap-2 mb-3 flex-wrap">
          {attachments.map((att, i) => (
            <div key={i} className="relative group">
              {att.type === "image" ? (
                <img
                  src={`data:${att.mimeType};base64,${att.data}`}
                  alt={att.name}
                  className="w-20 h-20 object-cover rounded-lg border-2 border-gray-200 shadow-sm"
                />
              ) : (
                <div className="w-20 h-20 flex flex-col items-center justify-center bg-gray-100 rounded-lg border-2 border-gray-200">
                  <svg className="w-6 h-6 text-red-500 mb-1" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z"/>
                  </svg>
                  <span className="text-xs text-center px-1 text-gray-600 truncate w-full">
                    {att.name}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => removeAttachment(i)}
                className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full text-sm font-bold shadow-md opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-end gap-2">
        <VoiceButton onResult={handleVoiceResult} disabled={isStreaming} />

        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question or paste screenshot (Ctrl+V)..."
            disabled={isStreaming}
            rows={1}
            className="w-full resize-none rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:border-gray-400 disabled:bg-gray-50 transition-colors"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            style={{ minHeight: "36px", maxHeight: "100px" }}
          />
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isStreaming}
          className="p-2 text-gray-400 hover:text-gray-600 rounded-lg disabled:opacity-50 transition-colors"
          title="Attach file"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
          </svg>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,.pdf"
          multiple
          onChange={handleFileChange}
          hidden
        />

        <button
          type="submit"
          disabled={isStreaming || (!input.trim() && attachments.length === 0)}
          className="p-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isStreaming ? (
            <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          )}
        </button>
      </div>
    </form>
  );
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.split(",")[1]);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
