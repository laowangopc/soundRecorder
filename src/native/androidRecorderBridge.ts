import { Capacitor, PluginListenerHandle, registerPlugin } from '@capacitor/core';
import { PermissionsState, RecordingScene, VadMode } from '../types';

export interface NativeStartOptions {
  scene: RecordingScene;
  thresholdSec: number;
  pocketDenoiseEnabled: boolean;
}

export interface NativeConfigOptions {
  thresholdSec?: number;
  pocketDenoiseEnabled?: boolean;
}

export interface NativeTickPayload {
  totalSec: number;
  voiceSec: number;
  silenceSec: number;
  continuousSilenceSec: number;
  vadMode: VadMode;
  isManualPaused: boolean;
  waveLevels: number[];
}

export interface NativeStopResult {
  audioFilePath: string | null;
  totalSec: number;
  voiceSec: number;
  silenceSec: number;
  discarded?: boolean;
}

interface ShengjiRecorderPluginContract {
  startRecording(options: NativeStartOptions): Promise<{ started: boolean }>;
  stopRecording(): Promise<NativeStopResult>;
  discardRecording(): Promise<{ discarded: boolean }>;
  toggleManualPause(): Promise<void>;
  updateConfig(options: NativeConfigOptions): Promise<void>;
  getPermissionsStatus(): Promise<PermissionsState>;
  requestPermission(options: { permission: keyof PermissionsState }): Promise<PermissionsState>;
  addListener(
    eventName: 'recorderTick',
    listenerFunc: (payload: NativeTickPayload) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'recorderError',
    listenerFunc: (payload: { message: string }) => void
  ): Promise<PluginListenerHandle>;
}

const ShengjiRecorder = registerPlugin<ShengjiRecorderPluginContract>('ShengjiRecorder');

export function isAndroidNative(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function normalizeNativeAudioUrl(
  filePath: string | null | undefined,
  converter: (path: string) => string = (path) => Capacitor.convertFileSrc(path)
): string | undefined {
  if (!filePath || typeof filePath !== 'string') return undefined;
  const trimmed = filePath.trim();
  if (!trimmed) return undefined;
  return converter(trimmed);
}

export function normalizeWaveLevels(rawLevels: unknown, targetCount = 24): number[] {
  if (!Array.isArray(rawLevels) || rawLevels.length === 0) {
    return Array(targetCount).fill(0.16);
  }
  return Array.from({ length: targetCount }, (_, idx) => {
    const srcIdx = Math.min(
      rawLevels.length - 1,
      Math.floor((idx * rawLevels.length) / targetCount)
    );
    const val = Number(rawLevels[srcIdx]);
    if (!Number.isFinite(val)) return 0.16;
    return Math.min(1, Math.max(0.14, val));
  });
}

export function mergeNativePermissions(
  current: PermissionsState,
  incoming: Partial<PermissionsState> | null | undefined
): PermissionsState {
  if (!incoming) return current;
  return {
    mic: incoming.mic === 'granted' || incoming.mic === 'pending' ? incoming.mic : current.mic,
    notification:
      incoming.notification === 'granted' || incoming.notification === 'pending'
        ? incoming.notification
        : current.notification,
    battery:
      incoming.battery === 'granted' || incoming.battery === 'pending'
        ? incoming.battery
        : current.battery,
  };
}

export async function startNativeRecording(options: NativeStartOptions): Promise<boolean> {
  if (!isAndroidNative()) return false;
  const res = await ShengjiRecorder.startRecording(options);
  return Boolean(res?.started);
}

export async function stopNativeRecording(): Promise<{
  audioUrl?: string;
  totalSec: number;
  voiceSec: number;
  silenceSec: number;
}> {
  const res = await ShengjiRecorder.stopRecording();
  return {
    audioUrl: normalizeNativeAudioUrl(res.audioFilePath),
    totalSec: Number(res.totalSec) || 0,
    voiceSec: Number(res.voiceSec) || 0,
    silenceSec: Number(res.silenceSec) || 0,
  };
}

export async function discardNativeRecording(): Promise<void> {
  if (!isAndroidNative()) return;
  await ShengjiRecorder.discardRecording();
}

export async function toggleNativeManualPause(): Promise<void> {
  if (!isAndroidNative()) return;
  await ShengjiRecorder.toggleManualPause();
}

export async function updateNativeConfig(options: NativeConfigOptions): Promise<void> {
  if (!isAndroidNative()) return;
  await ShengjiRecorder.updateConfig(options);
}

export async function getNativePermissionsStatus(): Promise<PermissionsState | null> {
  if (!isAndroidNative()) return null;
  return ShengjiRecorder.getPermissionsStatus();
}

export async function requestNativePermission(
  permission: keyof PermissionsState
): Promise<PermissionsState | null> {
  if (!isAndroidNative()) return null;
  return ShengjiRecorder.requestPermission({ permission });
}

export async function subscribeNativeRecorderTicks(
  onTick: (payload: NativeTickPayload) => void
): Promise<PluginListenerHandle | null> {
  if (!isAndroidNative()) return null;
  return ShengjiRecorder.addListener('recorderTick', onTick);
}
