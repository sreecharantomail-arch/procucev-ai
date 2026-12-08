import { useEffect, useState } from "react";
import { Cpu, Globe, Info, Mic } from "lucide-react";
import { api } from "../services/api";
import type { AppConfig, HealthStatus, LanguageOption } from "../types/transcription";

interface SettingsPageProps {
  preferredLanguage: LanguageOption;
  onChangePreferredLanguage: (lang: LanguageOption) => void;
}

export function SettingsPage({
  preferredLanguage,
  onChangePreferredLanguage,
}: SettingsPageProps) {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [micStatus, setMicStatus] = useState<string>("Checking...");

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => setHealth(null));
    api.getConfig().then(setConfig).catch(() => setConfig(null));

    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions
        .query({ name: "microphone" as PermissionName })
        .then((res) => setMicStatus(res.state))
        .catch(() => setMicStatus("Prompt / Browser-managed"));
    } else {
      setMicStatus("Browser-managed");
    }
  }, []);

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-bold text-white">Settings</h2>
        <p className="text-sm text-slate-400 mt-1">
          Configure language preferences and inspect AI engine &amp; audio status.
        </p>
      </div>

      <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-6 space-y-4">
        <div className="flex items-center gap-2.5 text-white font-semibold">
          <Globe className="h-4 w-4 text-violet-400" />
          <h3>Preferred Transcription Language</h3>
        </div>
        <select
          value={preferredLanguage}
          onChange={(e) => onChangePreferredLanguage(e.target.value as LanguageOption)}
          className="w-full sm:w-72 px-4 py-2.5 rounded-xl bg-[#070b14] border border-slate-800 text-sm text-white focus:outline-none focus:border-violet-500"
        >
          <option value="auto">Automatic Multilingual (English + Hindi / Hinglish)</option>
          <option value="en">English</option>
          <option value="hi">Hindi</option>
        </select>
      </div>

      <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-6 space-y-4">
        <div className="flex items-center gap-2.5 text-white font-semibold">
          <Cpu className="h-4 w-4 text-blue-400" />
          <h3>AI Model Information</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="p-3.5 rounded-xl bg-[#070b14] border border-slate-800/80">
            <p className="text-xs text-slate-400">Engine</p>
            <p className="text-white font-medium mt-1">Faster-Whisper</p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#070b14] border border-slate-800/80">
            <p className="text-xs text-slate-400">Model Size</p>
            <p className="text-white font-medium mt-1">
              {config?.whisper_model_size || health?.whisper_model || "base"}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#070b14] border border-slate-800/80">
            <p className="text-xs text-slate-400">Device / Compute</p>
            <p className="text-white font-medium mt-1">
              {config ? `${config.whisper_device} (${config.whisper_compute_type})` : "cpu (int8)"}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#070b14] border border-slate-800/80">
            <p className="text-xs text-slate-400">Model Loaded</p>
            <p className="text-white font-medium mt-1">
              {health ? (health.whisper_loaded ? "Loaded in memory" : "Lazy-load on first stream") : "Unknown"}
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-6 space-y-3">
        <div className="flex items-center gap-2.5 text-white font-semibold">
          <Mic className="h-4 w-4 text-emerald-400" />
          <h3>Audio Input Status</h3>
        </div>
        <p className="text-sm text-slate-300 capitalize">
          Microphone Permission: <span className="text-white font-medium">{micStatus}</span>
        </p>
      </div>

      <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-6 space-y-2">
        <div className="flex items-center gap-2.5 text-white font-semibold">
          <Info className="h-4 w-4 text-slate-400" />
          <h3>Application Information</h3>
        </div>
        <p className="text-sm text-slate-400">
          Voxora AI v1.0.0 — Real-Time Multilingual Speech-to-Text Platform.
        </p>
      </div>
    </div>
  );
}

