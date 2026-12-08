import { useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { DashboardPage } from "./pages/DashboardPage";
import { EditorPage } from "./pages/EditorPage";
import { HistoryPage } from "./pages/HistoryPage";
import { LiveTranscriptionPage } from "./pages/LiveTranscriptionPage";
import { SettingsPage } from "./pages/SettingsPage";
import type { LanguageOption, PageView, Transcription } from "./types/transcription";

export function App() {
  const [activePage, setActivePage] = useState<PageView>("dashboard");
  const [selectedTranscription, setSelectedTranscription] = useState<Transcription | null>(null);
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageOption>("auto");

  const openEditor = (item: Transcription) => {
    setSelectedTranscription(item);
    setActivePage("editor");
  };

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col md:flex-row">
      <Sidebar activePage={activePage} onNavigate={setActivePage} />

      <main className="flex-1 p-5 md:p-8 lg:p-10 max-w-6xl w-full mx-auto overflow-y-auto">
        {activePage === "dashboard" && (
          <DashboardPage onNavigate={setActivePage} onOpenEditor={openEditor} />
        )}

        {activePage === "live" && (
          <LiveTranscriptionPage
            defaultLanguage={preferredLanguage}
            onSaved={(saved) => openEditor(saved)}
          />
        )}

        {activePage === "history" && <HistoryPage onOpenEditor={openEditor} />}

        {activePage === "editor" && selectedTranscription && (
          <EditorPage
            transcription={selectedTranscription}
            onBack={() => setActivePage("history")}
            onSaved={(updated) => {
              setSelectedTranscription(updated);
              setActivePage("history");
            }}
            onDeleted={() => {
              setSelectedTranscription(null);
              setActivePage("history");
            }}
          />
        )}

        {activePage === "settings" && (
          <SettingsPage
            preferredLanguage={preferredLanguage}
            onChangePreferredLanguage={setPreferredLanguage}
          />
        )}
      </main>
    </div>
  );
}

export default App;

