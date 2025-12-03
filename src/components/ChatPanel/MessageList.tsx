import { useEffect, useRef } from "react";
import { Message } from "./Message";
import type { Message as MessageType } from "../../types";

interface MessageListProps {
  messages: MessageType[];
  streamingContent: string;
  onRegenerate?: () => void;
  isStreaming?: boolean;
}

export function MessageList({ messages, streamingContent, onRegenerate, isStreaming }: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const prevLengthRef = useRef(messages.length);
  const prevStreamingRef = useRef("");

  // Auto-scroll to new messages
  useEffect(() => {
    if (!scrollRef.current) return;

    const shouldScroll =
      messages.length > prevLengthRef.current ||
      (streamingContent && streamingContent !== prevStreamingRef.current);

    if (shouldScroll) {
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTo({
            top: scrollRef.current.scrollHeight,
            behavior: streamingContent ? "auto" : "smooth",
          });
        }
      });
    }

    prevLengthRef.current = messages.length;
    prevStreamingRef.current = streamingContent;
  }, [messages.length, streamingContent]);

  return (
    <div
      ref={scrollRef}
      className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-2"
    >
      {messages.length === 0 && !streamingContent ? (
        <div className="flex flex-col items-center justify-center h-full text-gray-400">
          <p className="text-sm">Type a question or paste a screenshot</p>
        </div>
      ) : (
        <div className="space-y-0">
          {messages.map((msg, index) => {
            const isLastAssistant =
              msg.role === "assistant" &&
              index === messages.length - 1 &&
              !streamingContent;

            return (
              <Message
                key={msg.id}
                role={msg.role}
                content={msg.content || msg.chatText}
                hasImage={msg.hasImage}
                hasFile={msg.hasFile}
                showRegenerate={isLastAssistant && !!onRegenerate}
                onRegenerate={onRegenerate}
                isStreaming={isStreaming}
              />
            );
          })}
          {streamingContent && (
            <Message role="assistant" content={streamingContent} />
          )}
        </div>
      )}
    </div>
  );
}
