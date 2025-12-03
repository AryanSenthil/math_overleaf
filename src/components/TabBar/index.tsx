import { Tab } from "./Tab";
import type { Session } from "../../types";

interface TabBarProps {
  sessions: Session[];
  currentSessionId: string | null;
  onSelectSession: (id: string) => void;
  onCreateSession: () => void;
  onDeleteSession: (id: string) => void;
  onRenameSession: (id: string, newTitle: string) => void;
}

export function TabBar({
  sessions,
  currentSessionId,
  onSelectSession,
  onCreateSession,
  onDeleteSession,
  onRenameSession,
}: TabBarProps) {
  return (
    <div className="flex flex-col gap-1">
      {/* New problem button */}
      <button
        onClick={onCreateSession}
        className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:bg-white rounded-lg transition-colors text-sm w-full"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
        New Problem
      </button>

      {/* Problem list */}
      {sessions.map((session) => (
        <Tab
          key={session.id}
          id={session.id}
          title={session.title}
          isActive={currentSessionId === session.id}
          onSelect={() => onSelectSession(session.id)}
          onDelete={() => onDeleteSession(session.id)}
          onRename={(newTitle) => onRenameSession(session.id, newTitle)}
        />
      ))}
    </div>
  );
}
