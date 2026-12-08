import type {
  AppConfig,
  DashboardStats,
  HealthStatus,
  Transcription,
  TranscriptionListResponse,
} from "../types/transcription";

const DEFAULT_API_BASE = import.meta.env.DEV
  ? "http://localhost:8000"
  : "https://voxora-ai-wkl8.onrender.com";
const DEFAULT_WS_BASE = import.meta.env.DEV
  ? "ws://localhost:8000"
  : "wss://voxora-ai-wkl8.onrender.com";

const API_BASE = import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE;
export const WS_BASE = import.meta.env.VITE_WS_BASE_URL || DEFAULT_WS_BASE;

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    throw new Error(errBody.detail || `Request failed with status ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const api = {
  getHealth: () => request<HealthStatus>("/api/health"),
  getConfig: () => request<AppConfig>("/api/config"),
  getDashboardStats: () => request<DashboardStats>("/api/dashboard/stats"),
  listTranscriptions: (search = "", page = 1, pageSize = 10) => {
    const params = new URLSearchParams({
      page: String(page),
      page_size: String(pageSize),
    });
    if (search.trim()) {
      params.set("search", search.trim());
    }
    return request<TranscriptionListResponse>(`/api/transcriptions?${params.toString()}`);
  },
  getTranscription: (id: string) => request<Transcription>(`/api/transcriptions/${id}`),
  createTranscription: (payload: {
    title: string;
    transcript_text: string;
    detected_language: string;
    duration_seconds: number;
  }) =>
    request<Transcription>("/api/transcriptions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateTranscription: (
    id: string,
    payload: {
      title?: string;
      transcript_text?: string;
      detected_language?: string;
      duration_seconds?: number;
    }
  ) =>
    request<Transcription>(`/api/transcriptions/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteTranscription: (id: string) =>
    request<void>(`/api/transcriptions/${id}`, {
      method: "DELETE",
    }),
};

