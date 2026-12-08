import { useEffect, useRef, useState } from "react";
import { Check, Copy, Mic, Pause, Play, RotateCcw, Save, Square } from "lucide-react";
import { AudioVisualizer } from "../components/AudioVisualizer";
import { api, WS_BASE } from "../services/api";
import type { LanguageOption, Transcription } from "../types/transcription";
import { formatDuration } from "../utils/format";

interface LiveTranscriptionPageProps {
  defaultLanguage: LanguageOption;
  onSaved: (item: Transcription) => void;
}

function downsampleTo16k(input: Float32Array, inputSampleRate: number): Int16Array {
  if (inputSampleRate === 16000) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }
  const ratio = inputSampleRate / 16000;
  const newLength = Math.round(input.length / ratio);
  const out = new Int16Array(newLength);
  for (let i = 0; i < newLength; i++) {
    const idx = Math.min(input.length - 1, Math.round(i * ratio));
    const s = Math.max(-1, Math.min(1, input[idx]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

export function LiveTranscriptionPage({
  defaultLanguage,
  onSaved,
}: LiveTranscriptionPageProps) {
  const [language, setLanguage] = useState<LanguageOption>(defaultLanguage);
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [statusText, setStatusText] = useState("Ready to record");
  const [finalizedText, setFinalizedText] = useState("");
  const [provisionalText, setProvisionalText] = useState("");
  const [detectedLang, setDetectedLang] = useState<string>(defaultLanguage);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const isPausedRef = useRef(false);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    if (!isRecording || isPaused) return;
    const timer = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecording, isPaused]);

  useEffect(() => {
    return () => {
      cleanupAudio();
      wsRef.current?.close();
    };
  }, []);

  const cleanupAudio = () => {
    processorRef.current?.disconnect();
    processorRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setAnalyser(null);
  };

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const ws = new WebSocket(`${WS_BASE}/ws/transcribe`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: "config", language }));
        setStatusText("Listening...");
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.type === "status") {
          if (msg.status === "processing") setStatusText("Transcribing...");
          else if (msg.status === "finalized") setStatusText("Finalized");
          else if (msg.status === "connected") setStatusText("Listening...");
        } else if (msg.type === "transcript") {
          setFinalizedText(msg.finalized || "");
          setProvisionalText(msg.provisional || "");
          if (msg.language) setDetectedLang(msg.language);
          if (msg.is_final) setStatusText("Completed");
          else setStatusText("Listening...");
        } else if (msg.type === "error") {
          setError(msg.message || "Transcription error");
        }
      };

      ws.onerror = () => {
        setError("WebSocket connection error. Ensure the backend server is running.");
      };

      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyserNode = audioCtx.createAnalyser();
      analyserNode.fftSize = 256;
      source.connect(analyserNode);
      setAnalyser(analyserNode);

      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;
      processor.onaudioprocess = (e) => {
        if (isPausedRef.current) return;
        if (ws.readyState !== WebSocket.OPEN) return;
        const inputData = e.inputBuffer.getChannelData(0);
        const pcm16 = downsampleTo16k(inputData, audioCtx.sampleRate);
        ws.send(pcm16.buffer);
      };

      source.connect(processor);
      processor.connect(audioCtx.destination);

      setIsRecording(true);
      setIsPaused(false);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? `Microphone access error: ${err.message}`
          : "Unable to access microphone."
      );
      cleanupAudio();
    }
  };

  const stopRecording = () => {
    cleanupAudio();
    setIsRecording(false);
    setIsPaused(false);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "stop" }));
      setStatusText("Finalizing...");
    } else {
      setStatusText("Stopped");
    }
  };

  const togglePause = () => {
    setIsPaused((prev) => {
      const next = !prev;
      setStatusText(next ? "Paused" : "Listening...");
      return next;
    });
  };

  const handleClear = () => {
    setFinalizedText("");
    setProvisionalText("");
    setElapsedSeconds(0);
    setTitle("");
    setError(null);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "reset" }));
    }
  };

  const fullText = [finalizedText, provisionalText].filter(Boolean).join(" ").trim();

  const handleCopy = async () => {
    if (!fullText) return;
    await navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSave = async () => {
    if (!fullText) {
      setError("Nothing to save yet.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const autoTitle =
        title.trim() || `Recording ${new Date().toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`;
      const saved = await api.createTranscription({
        title: autoTitle,
        transcript_text: fullText,
        detected_language: detectedLang || language,
        duration_seconds: elapsedSeconds,
      });
      onSaved(saved);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save transcription");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Live Transcription</h2>
          <p className="text-sm text-slate-400 mt-1">
            Speak naturally in English, Hindi, or Hinglish.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            disabled={isRecording}
            value={language}
            onChange={(e) => setLanguage(e.target.value as LanguageOption)}
            className="px-3.5 py-2 rounded-xl bg-[#0b1120] border border-slate-800 text-sm text-white disabled:opacity-50 focus:outline-none focus:border-violet-500"
          >
            <option value="auto">Auto Multilingual (EN + HI)</option>
            <option value="en">English</option>
            <option value="hi">Hindi</option>
          </select>

          <div className="px-3.5 py-2 rounded-xl bg-[#0b1120] border border-slate-800 text-sm font-mono text-violet-300">
            {formatDuration(elapsedSeconds)}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isRecording && !isPaused
                  ? "bg-red-500 animate-pulse"
                  : isPaused
                  ? "bg-amber-400"
                  : "bg-slate-600"
              }`}
            />
            <span className="text-xs font-medium text-slate-300">{statusText}</span>
          </div>
          {detectedLang && (
            <span className="text-xs text-slate-400">
              Detected: <strong className="text-violet-300 uppercase">{detectedLang}</strong>
            </span>
          )}
        </div>

        <AudioVisualizer analyser={analyser} isRecording={isRecording} isPaused={isPaused} />

        <div className="flex flex-wrap items-center gap-3">
          {!isRecording ? (
            <button
              onClick={startRecording}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 cursor-pointer"
            >
              <Mic className="h-4 w-4" />
              <span>Start Recording</span>
            </button>
          ) : (
            <>
              <button
                onClick={stopRecording}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-semibold text-white cursor-pointer"
              >
                <Square className="h-4 w-4" />
                <span>Stop Recording</span>
              </button>
              <button
                onClick={togglePause}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-medium text-slate-200 cursor-pointer"
              >
                {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                <span>{isPaused ? "Resume" : "Pause"}</span>
              </button>
            </>
          )}

          <button
            onClick={handleCopy}
            disabled={!fullText}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-sm font-medium text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>

          <button
            onClick={handleClear}
            disabled={!fullText && elapsedSeconds === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-sm font-medium text-slate-300 disabled:opacity-40 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Clear</span>
          </button>
        </div>

        <div className="min-h-48 rounded-xl bg-[#070b14] border border-slate-800 p-4 text-base leading-relaxed">
          {!fullText ? (
            <p className="text-slate-500 text-sm">
              Your live transcription will appear here. Finalized words appear in crisp white; provisional in-progress words appear in italic violet.
            </p>
          ) : (
            <p>
              <span className="text-slate-100">{finalizedText}</span>
              {provisionalText && (
                <span className="text-violet-300/80 italic">
                  {finalizedText ? " " : ""}
                  {provisionalText}
                </span>
              )}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Optional title (e.g., Team Standup Notes)"
            className="flex-1 px-4 py-2.5 rounded-xl bg-[#070b14] border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
          />
          <button
            onClick={handleSave}
            disabled={saving || !fullText}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white disabled:opacity-40 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Saving..." : "Save Transcription"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

