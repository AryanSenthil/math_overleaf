import { ReactNode, useState } from "react";

interface LayoutProps {
  tabBar: ReactNode;
  chatPanel: ReactNode;
  equationPanel: ReactNode;
}

export function Layout({ tabBar, chatPanel, equationPanel }: LayoutProps) {
  const [showHistory, setShowHistory] = useState(false);

  return (
    <div className="h-screen flex flex-col bg-gray-50">

      {/* Main Content */}
      <main className="flex-1 flex overflow-hidden">
        {/* History Sidebar - collapsible, on left */}
        {showHistory && (
          <div className="w-64 flex-shrink-0 bg-gray-50 border-r border-gray-200 overflow-hidden flex flex-col">
            <div className="px-3 py-2 border-b border-gray-200 flex items-center justify-between">
              <span className="text-sm font-medium text-gray-600">History</span>
              <button
                onClick={() => setShowHistory(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              {tabBar}
            </div>
          </div>
        )}

        {/* Chat Panel */}
        <div className={`${showHistory ? "flex-1" : "w-[45%]"} flex flex-col bg-white min-w-0 border-r border-gray-200 overflow-hidden`}>
          {/* History toggle button */}
          {!showHistory && (
            <button
              onClick={() => setShowHistory(true)}
              className="absolute top-2 left-2 z-10 flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg bg-white border border-gray-200 text-gray-500 hover:bg-gray-50 transition-colors shadow-sm"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              History
            </button>
          )}
          {chatPanel}
        </div>

        {/* Equation Panel */}
        <div className={`${showHistory ? "w-[45%]" : "flex-1"} flex flex-col bg-white min-w-0 overflow-hidden`}>
          {equationPanel}
        </div>
      </main>
    </div>
  );
}
