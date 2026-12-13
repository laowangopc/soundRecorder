export type ViewName =
  | 'home'
  | 'recording'
  | 'processing'
  | 'minutes'
  | 'settings'
  | 'permissions';

export type RecordingScene = 'pocket' | 'meeting' | 'casual';

export interface ScenePreset {
  id: RecordingScene;
  label: string;
  shortLabel: string;
  icon: string;
  ctaLabel: string;
  heroTitle: string;
  heroDesc: string;
  acousticNote: string;
  defaultThresholdSec: number;
}

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
}

export interface TranscriptEntry {
  id: string;
  type: 'speech' | 'silence-gap';
  speaker?: string;
  timestamp?: string;
  text: string;
}

export interface Meeting {
  id: string;
  scene: RecordingScene;
  title: string;
  dateLabel: string;
  voiceDurationSec: number;
  silenceSkippedSec: number;
  summaryPreview: string;
  conclusions: string[];
  todos: TodoItem[];
  transcript: TranscriptEntry[];
  audioUrl?: string;
}

export type PermissionStatus = 'granted' | 'pending';

export interface PermissionsState {
  mic: PermissionStatus;
  notification: PermissionStatus;
  battery: PermissionStatus;
}

export type VadMode = 'voice' | 'auto-paused' | 'manual-paused';
