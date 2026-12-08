import { useState } from "react";
import { ArrowLeft, Check, Copy, Save, Trash2 } from "lucide-react";
import { api } from "../services/api";
import type { Transcription } from "../types/transcription";
import { formatDateTime, formatDuration, formatLanguageLabel } from "../utils/format";

interface EditorPageProps {
  transcription: Transcription;
  onBack: () => void;
  onSaved: (updated: Transcription) => void;
  onDeleted: () => void;
}

export function EditorPage({ transcription, onBack, onSaved, onDeleted }: EditorPageProps) {
  const [title, setTitle] = useState(transcription.title);
  const [text, setText] = useState(transcription.transcript_text);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!title.trim() || !text.trim()) {
      setError("Title and transcription text cannot be empty.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await api.updateTranscription(transcription.id, {
        title: title.trim(),
        transcript_text: text.trim(),
      });
      onSaved(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save changes");
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete this transcription permanently?")) return;
    try {
      await api.deleteTranscription(transcription.id);
      onDeleted();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to History</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "Copied" : "Copy Text"}</span>
          </button>
          <button
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-xs font-medium text-red-300 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-6 space-y-5">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
          <span className="px-2.5 py-1 rounded-md bg-violet-500/15 border border-violet-500/25 text-violet-300 font-medium">
            {formatLanguageLabel(transcription.detected_language)}
          </span>
          <span>Duration: {formatDuration(transcription.duration_seconds)}</span>
          <span>Created: {formatDateTime(transcription.created_at)}</span>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">
            Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-[#070b14] border border-slate-800 text-white text-sm focus:outline-none focus:border-violet-500"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">
            Transcription Text
          </label>
          <textarea
            rows={10}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-[#070b14] border border-slate-800 text-slate-100 text-sm leading-relaxed focus:outline-none focus:border-violet-500 resize-y"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={onBack}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-medium text-slate-300 cursor-pointer"
          >
            Cancel
          </button>
          <button
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

