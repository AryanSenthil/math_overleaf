import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  Message,
  Equation,
  Variable,
  Session,
  Attachment,
  StreamEvent,
} from "../types";

interface SessionStore {
  // State
  sessions: Session[];
  currentSessionId: string | null;
  messages: Message[];
  equations: Equation[];
  variables: Variable[];
  isStreaming: boolean;
  streamingContent: string;
  hasLoadedSessions: boolean;

  // Actions
  loadSessions: () => Promise<void>;
  setCurrentSession: (id: string) => Promise<void>;
  createSession: () => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
  renameSession: (id: string, newTitle: string) => Promise<void>;
  sendMessage: (content: string, attachments: Attachment[]) => Promise<void>;
  regenerateLastResponse: () => Promise<void>;
  clearEquations: () => void;
  ensureSession: () => Promise<string>;
}

export const useSessionStore = create<SessionStore>()(
  persist(
    (set, get) => ({
      sessions: [],
      currentSessionId: null,
      messages: [],
      equations: [],
      variables: [],
      isStreaming: false,
      streamingContent: "",
      hasLoadedSessions: false,

      loadSessions: async () => {
        try {
          const response = await fetch("/api/sessions?userId=default-user");
          const sessions = await response.json();
          set({ sessions, hasLoadedSessions: true });

          if (sessions.length > 0 && !get().currentSessionId) {
            await get().setCurrentSession(sessions[0].id);
          }
        } catch (error) {
          console.error("Failed to load sessions:", error);
          set({ hasLoadedSessions: true });
        }
      },

      setCurrentSession: async (id: string) => {
        set({ currentSessionId: id });

        try {
          const response = await fetch(`/api/sessions/${id}`);
          const session = await response.json();

          // Use content for display
          const messages = session.messages.map((m: { id: string; role: string; chatText: string; content?: string; hasImage: boolean; hasFile: boolean; createdAt: string }) => ({
            id: m.id,
            role: m.role as "user" | "assistant",
            content: m.content || m.chatText,
            chatText: m.chatText,
            hasImage: m.hasImage,
            hasFile: m.hasFile,
            createdAt: m.createdAt,
          }));

          set({
            messages,
            equations: session.equations,
            variables: session.variables,
          });
        } catch (error) {
          console.error("Failed to load session:", error);
        }
      },

      createSession: async () => {
        try {
          const response = await fetch("/api/sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId: "default-user" }),
          });
          const session = await response.json();

          set((state) => ({
            sessions: [session, ...state.sessions],
            currentSessionId: session.id,
            messages: [],
            equations: [],
            variables: [],
          }));
        } catch (error) {
          console.error("Failed to create session:", error);
        }
      },

      deleteSession: async (id: string) => {
        try {
          await fetch(`/api/sessions/${id}`, { method: "DELETE" });

          set((state) => {
            const sessions = state.sessions.filter((s) => s.id !== id);
            const newCurrentId =
              state.currentSessionId === id
                ? sessions[0]?.id || null
                : state.currentSessionId;
            return { sessions, currentSessionId: newCurrentId };
          });

          const newId = get().currentSessionId;
          if (newId) {
            await get().setCurrentSession(newId);
          } else {
            set({ messages: [], equations: [], variables: [] });
          }
        } catch (error) {
          console.error("Failed to delete session:", error);
        }
      },

      renameSession: async (id: string, newTitle: string) => {
        try {
          await fetch(`/api/sessions/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: newTitle }),
          });

          set((state) => ({
            sessions: state.sessions.map((s) =>
              s.id === id ? { ...s, title: newTitle } : s
            ),
          }));
        } catch (error) {
          console.error("Failed to rename session:", error);
        }
      },

      sendMessage: async (content: string, attachments: Attachment[]) => {
        // Ensure we have a session before sending
        const sessionId = await get().ensureSession();
        if (!sessionId) return;

        set({ isStreaming: true, streamingContent: "" });

        const userMessage: Message = {
          id: `temp-${Date.now()}`,
          role: "user",
          content: content,
          chatText: content,
          hasImage: attachments.some((a) => a.type === "image"),
          hasFile: attachments.some((a) => a.type === "file"),
          createdAt: new Date().toISOString(),
        };
        set((state) => ({ messages: [...state.messages, userMessage] }));

        try {
          const response = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sessionId, message: content, attachments }),
          });

          const reader = response.body?.getReader();
          if (!reader) throw new Error("No response body");

          const decoder = new TextDecoder();
          let assistantContent = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value);
            const lines = chunk.split("\n");

            for (const line of lines) {
              if (line.startsWith("data: ")) {
                try {
                  const data: StreamEvent = JSON.parse(line.slice(6));

                  if (data.type === "delta" && data.content) {
                    assistantContent += data.content;
                    set({ streamingContent: assistantContent });
                  } else if (data.type === "complete") {
                    // Use streamed content for display
                    const assistantMessage: Message = {
                      id: `msg-${Date.now()}`,
                      role: "assistant",
                      content: assistantContent,
                      chatText: assistantContent,
                      hasImage: false,
                      hasFile: false,
                      createdAt: new Date().toISOString(),
                    };

                    set((state) => {
                      // Update session title if new one was generated
                      const updatedSessions = data.newTitle
                        ? state.sessions.map((s) =>
                            s.id === sessionId ? { ...s, title: data.newTitle! } : s
                          )
                        : state.sessions;

                      return {
                        sessions: updatedSessions,
                        messages: [...state.messages, assistantMessage],
                        equations: [...state.equations, ...(data.equations || [])],
                        variables: state.variables,
                        streamingContent: "",
                      };
                    });
                  } else if (data.type === "error") {
                    console.error("Stream error:", data.message);
                  }
                } catch {
                  // Ignore JSON parse errors for incomplete chunks
                }
              }
            }
          }
        } catch (error) {
          console.error("Send message error:", error);
        } finally {
          set({ isStreaming: false });
        }
      },

      regenerateLastResponse: async () => {
        const sessionId = get().currentSessionId;
        if (!sessionId) return;

        const messages = get().messages;
        if (messages.length < 2) return;

        // Find the last assistant message and the user message before it
        const lastAssistantIndex = messages.length - 1;
        const lastAssistant = messages[lastAssistantIndex];
        if (lastAssistant.role !== "assistant") return;

        // Remove the last assistant message from UI
        set((state) => ({
          messages: state.messages.slice(0, -1),
          isStreaming: true,
          streamingContent: "",
        }));

        try {
          // Call regenerate endpoint
          const response = await fetch("/api/chat/regenerate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sessionId }),
          });

          const reader = response.body?.getReader();
          if (!reader) throw new Error("No response body");

          const decoder = new TextDecoder();
          let assistantContent = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value);
            const lines = chunk.split("\n");

            for (const line of lines) {
              if (line.startsWith("data: ")) {
                try {
                  const data: StreamEvent = JSON.parse(line.slice(6));

                  if (data.type === "delta" && data.content) {
                    assistantContent += data.content;
                    set({ streamingContent: assistantContent });
                  } else if (data.type === "complete") {
                    const assistantMessage: Message = {
                      id: `msg-${Date.now()}`,
                      role: "assistant",
                      content: assistantContent,
                      chatText: assistantContent,
                      hasImage: false,
                      hasFile: false,
                      createdAt: new Date().toISOString(),
                    };

                    // Reload equations from backend after regeneration
                    // The backend already deleted old equations and created new ones
                    const fetchUpdatedEquations = async () => {
                      try {
                        const res = await fetch(`/api/sessions/${sessionId}`);
                        const session = await res.json();
                        set({ equations: session.equations });
                      } catch (err) {
                        console.error("Failed to reload equations:", err);
                      }
                    };

                    set((state) => ({
                      messages: [...state.messages, assistantMessage],
                      streamingContent: "",
                    }));

                    // Fetch updated equations from backend
                    fetchUpdatedEquations();
                  } else if (data.type === "error") {
                    console.error("Stream error:", data.message);
                  }
                } catch {
                  // Ignore JSON parse errors for incomplete chunks
                }
              }
            }
          }
        } catch (error) {
          console.error("Regenerate error:", error);
          // Restore the old message on error
          set((state) => ({
            messages: [...state.messages, lastAssistant],
          }));
        } finally {
          set({ isStreaming: false });
        }
      },

      clearEquations: () => {
        set({ equations: [] });
      },

      ensureSession: async () => {
        let sessionId = get().currentSessionId;
        if (!sessionId) {
          // Create a new session if none exists
          await get().createSession();
          sessionId = get().currentSessionId;
        }
        return sessionId!;
      },
    }),
    {
      name: "math-solver-session",
      partialize: (state) => ({
        currentSessionId: state.currentSessionId,
      }),
    }
  )
);
