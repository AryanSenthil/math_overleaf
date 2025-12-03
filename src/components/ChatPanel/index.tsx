import { MessageList } from "./MessageList";
import { ChatInput } from "./ChatInput";
import type { Message, Attachment } from "../../types";

interface ChatPanelProps {
  messages: Message[];
  streamingContent: string;
  isStreaming: boolean;
  currentSessionId: string | null;
  onSendMessage: (message: string, attachments: Attachment[]) => Promise<void>;
  onRegenerate: () => Promise<void>;
}

export function ChatPanel({
  messages,
  streamingContent,
  isStreaming,
  currentSessionId,
  onSendMessage,
  onRegenerate,
}: ChatPanelProps) {
  return (
    <div className="chat-panel h-full flex flex-col bg-white overflow-hidden">
      {/* Minimal Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100 flex-shrink-0">
        <span className="text-sm font-medium text-gray-600">
          Chat {messages.length > 0 && `(${messages.length})`}
        </span>
        {isStreaming && (
          <div className="flex items-center gap-1.5 text-xs text-gray-500">
            <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-pulse"></div>
            Thinking...
          </div>
        )}
      </div>

      {/* Message list */}
      <MessageList
        messages={messages}
        streamingContent={streamingContent}
        onRegenerate={onRegenerate}
        isStreaming={isStreaming}
      />

      {/* Input */}
      <ChatInput
        onSend={onSendMessage}
        isStreaming={isStreaming}
        currentSessionId={currentSessionId}
      />
    </div>
  );
}
