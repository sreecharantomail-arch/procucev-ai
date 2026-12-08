export type LanguageOption = "auto" | "en" | "hi";

export type PageView = "dashboard" | "live" | "history" | "editor" | "settings";

export interface Transcription {
  id: string;
  title: string;
  transcript_text: string;
  detected_language: string;
  duration_seconds: number;
  created_at: string;
  updated_at: string;
}

export interface TranscriptionListResponse {
  items: Transcription[];
  total: number;
  page: number;
  page_size: number;
}

export interface DashboardStats {
  total_transcriptions: number;
  recent_transcriptions_count: number;
  total_duration_seconds: number;
  recent_transcriptions: Transcription[];
}

export interface HealthStatus {
  status: string;
  app_name: string;
  database: string;
  whisper_model: string;
  whisper_loaded: boolean;
}

export interface AppConfig {
  app_name: string;
  whisper_model_size: string;
  whisper_device: string;
  whisper_compute_type: string;
  max_audio_chunk_bytes: number;
  supported_languages: string[];
}

