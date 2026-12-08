import { useEffect, useState } from "react";
import { ArrowRight, Clock, FileText, Mic, Sparkles } from "lucide-react";
import { api } from "../services/api";
import type { DashboardStats, PageView, Transcription } from "../types/transcription";
import { formatDateTime, formatDuration, formatLanguageLabel } from "../utils/format";

interface DashboardPageProps {
  onNavigate: (page: PageView) => void;
  onOpenEditor: (item: Transcription) => void;
}

export function DashboardPage({ onNavigate, onOpenEditor }: DashboardPageProps) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getDashboardStats()
      .then((data) => {
        if (active) setStats(data);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load dashboard stats");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-br from-violet-950/50 via-[#0f172a] to-blue-950/40 border border-slate-800/80 p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-300 text-xs font-medium">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Real-Time Multilingual Speech AI</span>
          </div>
          <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
            Welcome to Voxora AI
          </h2>
          <p className="text-slate-400 text-sm md:text-base max-w-xl">
            Speak naturally in English, Hindi, or Hinglish and see every word transcribed in real time with persistent cloud storage.
          </p>
        </div>

        <button
          onClick={() => onNavigate("live")}
          className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white font-semibold text-sm shadow-lg shadow-violet-600/25 transition-all cursor-pointer shrink-0"
        >
          <Mic className="h-4 w-4" />
          <span>Quick Start Recording</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              Total Transcriptions
            </span>
            <FileText className="h-4 w-4 text-violet-400" />
          </div>
          <p className="text-3xl font-bold text-white mt-3">
            {loading ? "—" : stats?.total_transcriptions ?? 0}
          </p>
        </div>

        <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              Recent (7 Days)
            </span>
            <Mic className="h-4 w-4 text-blue-400" />
          </div>
          <p className="text-3xl font-bold text-white mt-3">
            {loading ? "—" : stats?.recent_transcriptions_count ?? 0}
          </p>
        </div>

        <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              Total Duration
            </span>
            <Clock className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="text-3xl font-bold text-white mt-3">
            {loading ? "—" : formatDuration(stats?.total_duration_seconds ?? 0)}
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-white">Recent Transcriptions</h3>
          <button
            onClick={() => onNavigate("history")}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-400 hover:text-violet-300 cursor-pointer"
          >
            <span>View all</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {loading ? (
          <p className="text-sm text-slate-400 py-6 text-center">Loading recent activity...</p>
        ) : !stats || stats.recent_transcriptions.length === 0 ? (
          <div className="text-center py-10 space-y-3">
            <p className="text-sm text-slate-400">No transcriptions saved yet.</p>
            <button
              onClick={() => onNavigate("live")}
              className="text-sm font-medium text-violet-400 hover:text-violet-300 cursor-pointer"
            >
              Start your first recording →
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {stats.recent_transcriptions.map((item) => (
              <div
                key={item.id}
                onClick={() => onOpenEditor(item)}
                className="py-3.5 flex items-center justify-between gap-4 hover:bg-slate-900/50 -mx-3 px-3 rounded-xl transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{item.title}</p>
                  <p className="text-xs text-slate-400 truncate mt-0.5">{item.transcript_text}</p>
                </div>
                <div className="text-right shrink-0">
                  <span className="inline-block px-2 py-0.5 rounded-md bg-slate-800 text-[11px] text-slate-300">
                    {formatLanguageLabel(item.detected_language)}
                  </span>
                  <p className="text-[11px] text-slate-500 mt-1">{formatDateTime(item.created_at)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

