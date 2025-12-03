import { useEffect } from "react";
import { Layout } from "./components/Layout";
import { TabBar } from "./components/TabBar";
import { ChatPanel } from "./components/ChatPanel";
import { EquationPanel } from "./components/EquationPanel";
import { useSessionStore } from "./stores/sessionStore";

function App() {
  const {
    sessions,
    currentSessionId,
    messages,
    equations,
    variables,
    isStreaming,
    streamingContent,
    loadSessions,
    setCurrentSession,
    createSession,
    deleteSession,
    renameSession,
    sendMessage,
    regenerateLastResponse,
    clearEquations,
  } = useSessionStore();

  // Load sessions on mount
  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  return (
    <Layout
      tabBar={
        <TabBar
          sessions={sessions}
          currentSessionId={currentSessionId}
          onSelectSession={setCurrentSession}
          onCreateSession={createSession}
          onDeleteSession={deleteSession}
          onRenameSession={renameSession}
        />
      }
      chatPanel={
        <ChatPanel
          messages={messages}
          streamingContent={streamingContent}
          isStreaming={isStreaming}
          currentSessionId={currentSessionId}
          onSendMessage={sendMessage}
          onRegenerate={regenerateLastResponse}
        />
      }
      equationPanel={
        <EquationPanel
          equations={equations}
          variables={variables}
          onClearEquations={clearEquations}
        />
      }
    />
  );
}

export default App;
