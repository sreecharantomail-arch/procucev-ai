import {
  AudioLines,
  History,
  LayoutDashboard,
  Mic,
  Settings,
} from "lucide-react";
import type { PageView } from "../types/transcription";

interface SidebarProps {
  activePage: PageView;
  onNavigate: (page: PageView) => void;
}

const navItems: { id: PageView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "live", label: "Live Transcription", icon: Mic },
  { id: "history", label: "History", icon: History },
  { id: "settings", label: "Settings", icon: Settings },
];

export function Sidebar({ activePage, onNavigate }: SidebarProps) {
  return (
    <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-slate-800/80 bg-[#0b1120]/90 backdrop-blur-xl flex flex-col">
      <div className="p-5 flex items-center gap-3 border-b border-slate-800/80">
        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-violet-500 to-blue-600 flex items-center justify-center shadow-lg shadow-violet-500/20">
          <AudioLines className="h-5 w-5 text-white" />
        </div>
        <div>
          <h1 className="text-base font-bold tracking-tight text-white">VOXORA AI</h1>
          <p className="text-[11px] text-slate-400">Speak Naturally. See Every Word.</p>
        </div>
      </div>

      <nav className="p-3 flex md:flex-col gap-1.5 overflow-x-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id || (activePage === "editor" && item.id === "history");
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? "bg-gradient-to-r from-violet-600/20 to-blue-600/20 text-white border border-violet-500/30 shadow-sm"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent"
              }`}
            >
              <Icon className={`h-4 w-4 ${isActive ? "text-violet-400" : "text-slate-400"}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="mt-auto hidden md:block p-4 m-3 rounded-xl bg-slate-900/70 border border-slate-800/80">
        <p className="text-xs font-medium text-slate-300">Multilingual Engine</p>
        <p className="text-[11px] text-slate-400 mt-1">
          Supports English, Hindi &amp; Hinglish code-switching via Faster-Whisper.
        </p>
      </div>
    </aside>
  );
}

