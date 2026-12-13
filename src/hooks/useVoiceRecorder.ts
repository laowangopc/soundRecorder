import type { PluginListenerHandle } from '@capacitor/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SIMULATED_LIVE_PHRASES_BY_SCENE } from '../data/initialMeetings';
import {
  discardNativeRecording,
  isAndroidNative,
  normalizeWaveLevels,
  startNativeRecording,
  stopNativeRecording,
  subscribeNativeRecorderTicks,
  toggleNativeManualPause,
  updateNativeConfig,
} from '../native/androidRecorderBridge';
import { RecordingScene, TranscriptEntry, VadMode } from '../types';
import { formatMmSs } from '../utils/formatTime';

interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechRecognitionResultItem;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const DEFAULT_BARS = [
  0.26, 0.38, 0.56, 0.44, 0.72, 0.88, 0.62, 0.48, 0.82, 0.94, 0.68, 0.52,
  0.86, 0.96, 0.74, 0.54, 0.80, 0.64, 0.46, 0.70, 0.52, 0.38, 0.30, 0.24,
];

export interface UseVoiceRecorderOptions {
  thresholdSec: number;
  scene: RecordingScene;
  pocketDenoiseEnabled: boolean;
}

export function useVoiceRecorder({
  thresholdSec,
  scene,
  pocketDenoiseEnabled,
}: UseVoiceRecorderOptions) {
  const [totalSec, setTotalSec] = useState(0);
  const [voiceSec, setVoiceSec] = useState(0);
  const [silenceSec, setSilenceSec] = useState(0);
  const [isVoiceActive, setIsVoiceActive] = useState(true);
  const [isManualPaused, setIsManualPaused] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [waveLevels, setWaveLevels] = useState<number[]>(DEFAULT_BARS);
  const [liveTranscript, setLiveTranscript] = useState<TranscriptEntry[]>([]);
  const [interimText, setInterimText] = useState('');
  const [continuousSilenceSec, setContinuousSilenceSec] = useState(0);

  const isRunningRef = useRef(false);
  const isVoiceActiveRef = useRef(true);
  const isManualPausedRef = useRef(false);
  const thresholdSecRef = useRef(thresholdSec);
  const sceneRef = useRef<RecordingScene>(scene);
  const pocketDenoiseRef = useRef<boolean>(pocketDenoiseEnabled);
  const voiceSecRef = useRef(0);
  const silenceSecRef = useRef(0);
  const simPhraseIndexRef = useRef(0);
  const consecutiveSilenceMsRef = useRef(0);
  const lastVoiceDetectedMsRef = useRef(Date.now());
  const micActiveRef = useRef(false);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const tickIntervalRef = useRef<number | null>(null);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const nativeListenerRef = useRef<PluginListenerHandle | null>(null);

  useEffect(() => {
    thresholdSecRef.current = thresholdSec;
    if (isAndroidNative() && isRunningRef.current) {
      void updateNativeConfig({ thresholdSec });
    }
  }, [thresholdSec]);

  useEffect(() => {
    sceneRef.current = scene;
  }, [scene]);

  useEffect(() => {
    pocketDenoiseRef.current = pocketDenoiseEnabled;
    if (isAndroidNative() && isRunningRef.current) {
      void updateNativeConfig({ pocketDenoiseEnabled });
    }
  }, [pocketDenoiseEnabled]);

  useEffect(() => {
    isVoiceActiveRef.current = isVoiceActive;
  }, [isVoiceActive]);

  useEffect(() => {
    isManualPausedRef.current = isManualPaused;
  }, [isManualPaused]);

  const clearNativeListener = useCallback(async () => {
    if (nativeListenerRef.current) {
      try {
        await nativeListenerRef.current.remove();
      } catch {
        // Ignore listener cleanup errors
      }
      nativeListenerRef.current = null;
    }
  }, []);

  const stopHardware = useCallback((): Promise<string | undefined> => {
    isRunningRef.current = false;

    if (tickIntervalRef.current !== null) {
      window.clearInterval(tickIntervalRef.current);
      tickIntervalRef.current = null;
    }

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (speechRecRef.current) {
      try {
        speechRecRef.current.onend = null;
        speechRecRef.current.stop();
      } catch {
        // Ignore cleanup errors
      }
      speechRecRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
      analyserRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;

    const releaseStream = () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
      }
      micActiveRef.current = false;
      setMicActive(false);
    };

    if (recorder && recorder.state !== 'inactive') {
      return new Promise((resolve) => {
        recorder.onstop = () => {
          const blob = new Blob(audioChunksRef.current, {
            type: recorder.mimeType || 'audio/webm',
          });
          audioChunksRef.current = [];
          releaseStream();
          if (blob.size > 0) {
            resolve(URL.createObjectURL(blob));
          } else {
            resolve(undefined);
          }
        };
        try {
          recorder.stop();
        } catch {
          releaseStream();
          resolve(undefined);
        }
      });
    }

    releaseStream();
    return Promise.resolve(undefined);
  }, []);

  const syncRecorderPauseState = useCallback((shouldRecord: boolean) => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;
    try {
      if (shouldRecord && recorder.state === 'paused') {
        recorder.resume();
      } else if (!shouldRecord && recorder.state === 'recording') {
        recorder.pause();
      }
    } catch {
      // Ignore state transition errors
    }
  }, []);

  const appendSilenceGapIfNeeded = useCallback(() => {
    setLiveTranscript((prev) => {
      if (prev.length === 0 || prev[prev.length - 1]?.type === 'silence-gap') {
        return prev;
      }
      return [
        ...prev,
        {
          id: `gap-${Date.now()}`,
          type: 'silence-gap',
          text: '已自动跳过无人声讨论间隙',
        },
      ];
    });
  }, []);

  const start = useCallback(async () => {
    await stopHardware();

    isRunningRef.current = true;
    isVoiceActiveRef.current = true;
    isManualPausedRef.current = false;
    voiceSecRef.current = 0;
    silenceSecRef.current = 0;
    simPhraseIndexRef.current = 0;
    consecutiveSilenceMsRef.current = 0;
    lastVoiceDetectedMsRef.current = Date.now();
    audioChunksRef.current = [];

    setTotalSec(0);
    setVoiceSec(0);
    setSilenceSec(0);
    setContinuousSilenceSec(0);
    setIsVoiceActive(true);
    setIsManualPaused(false);
    setLiveTranscript([]);
    setInterimText('');
    setWaveLevels(DEFAULT_BARS);

    // Native Android APK path: use ForegroundService + AudioRecord + 180Hz pocket DSP + 0.8s ring buffer
    if (isAndroidNative()) {
      await clearNativeListener();
      try {
        nativeListenerRef.current = await subscribeNativeRecorderTicks((tick) => {
          if (!isRunningRef.current) return;
          const wasVoice = isVoiceActiveRef.current;
          const nextVoice = tick.vadMode === 'voice';

          setTotalSec(tick.totalSec);
          voiceSecRef.current = tick.voiceSec;
          silenceSecRef.current = tick.silenceSec;
          setVoiceSec(tick.voiceSec);
          setSilenceSec(tick.silenceSec);
          setContinuousSilenceSec(tick.continuousSilenceSec);

          isVoiceActiveRef.current = nextVoice;
          isManualPausedRef.current = tick.isManualPaused;
          setIsVoiceActive(nextVoice);
          setIsManualPaused(tick.isManualPaused);
          setWaveLevels(normalizeWaveLevels(tick.waveLevels, DEFAULT_BARS.length));

          if (wasVoice && tick.vadMode === 'auto-paused') {
            appendSilenceGapIfNeeded();
          }
        });

        const started = await startNativeRecording({
          scene: sceneRef.current,
          thresholdSec: thresholdSecRef.current,
          pocketDenoiseEnabled: pocketDenoiseRef.current,
        });
        if (started) {
          micActiveRef.current = true;
          setMicActive(true);
          return;
        }
      } catch {
        await clearNativeListener();
      }
    }

    // Try real microphone capture in the background without blocking UI start
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });

        if (!isRunningRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        mediaStreamRef.current = stream;
        micActiveRef.current = true;
        setMicActive(true);

        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          analyser.smoothingTimeConstant = 0.72;

          if (sceneRef.current === 'pocket' && pocketDenoiseRef.current) {
            // High-pass filter cuts muffled fabric rubbing rumble (<180Hz) + gentle vocal gain boost
            const highpass = ctx.createBiquadFilter();
            highpass.type = 'highpass';
            highpass.frequency.value = 180;
            const vocalBoost = ctx.createGain();
            vocalBoost.gain.value = 1.35;
            source.connect(highpass);
            highpass.connect(vocalBoost);
            vocalBoost.connect(analyser);
          } else {
            source.connect(analyser);
          }

          audioContextRef.current = ctx;
          analyserRef.current = analyser;
        }

        if (typeof MediaRecorder !== 'undefined') {
          const recorder = new MediaRecorder(stream);
          recorder.ondataavailable = (ev) => {
            if (ev.data.size > 0) {
              audioChunksRef.current.push(ev.data);
            }
          };
          recorder.start(500);
          mediaRecorderRef.current = recorder;
        }

        // Optional Web Speech API for real live Mandarin transcript
        const win = window as unknown as {
          SpeechRecognition?: new () => SpeechRecognitionLike;
          webkitSpeechRecognition?: new () => SpeechRecognitionLike;
        };
        const SpeechRecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
        if (SpeechRecCtor) {
          try {
            const rec = new SpeechRecCtor();
            rec.continuous = true;
            rec.interimResults = true;
            rec.lang = 'zh-CN';
            rec.onresult = (event) => {
              let interim = '';
              for (let i = event.resultIndex; i < event.results.length; i += 1) {
                const res = event.results[i];
                const text = res[0]?.transcript?.trim();
                if (!text) continue;
                if (res.isFinal) {
                  setLiveTranscript((prev) => [
                    ...prev,
                    {
                      id: `speech-${Date.now()}-${i}`,
                      type: 'speech',
                      speaker: '发言人',
                      timestamp: formatMmSs(voiceSecRef.current),
                      text,
                    },
                  ]);
                  setInterimText('');
                } else {
                  interim += text;
                }
              }
              if (interim) setInterimText(interim);
            };
            rec.onerror = () => {};
            rec.onend = () => {
              if (isRunningRef.current && !isManualPausedRef.current) {
                try {
                  rec.start();
                } catch {
                  // Ignore restart conflicts
                }
              }
            };
            rec.start();
            speechRecRef.current = rec;
          } catch {
            // SpeechRecognition unsupported or blocked
          }
        }
      } catch {
        // Fallback smoothly to interactive simulation mode if mic permission is denied/unavailable
        micActiveRef.current = false;
        setMicActive(false);
      }
    }

    // Visual waveform + real-time RMS VAD loop (throttled state updates for silky CSS interpolation)
    let lastFrameTime = Date.now();
    let lastUiUpdateTime = 0;
    const updateWaveFrame = () => {
      if (!isRunningRef.current) return;
      const now = Date.now();
      const dt = now - lastFrameTime;
      lastFrameTime = now;

      const shouldEmitUi = now - lastUiUpdateTime >= 85;

      if (analyserRef.current && !isManualPausedRef.current) {
        const bins = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(bins);
        const avg = bins.reduce((sum, val) => sum + val, 0) / bins.length;
        const speakingNow = avg > 14;

        if (speakingNow) {
          lastVoiceDetectedMsRef.current = now;
          consecutiveSilenceMsRef.current = 0;
          if (shouldEmitUi) setContinuousSilenceSec(0);
          if (!isVoiceActiveRef.current) {
            isVoiceActiveRef.current = true;
            setIsVoiceActive(true);
            syncRecorderPauseState(true);
          }
        } else {
          consecutiveSilenceMsRef.current += dt;
          const silentSecs = Math.floor(consecutiveSilenceMsRef.current / 1000);
          if (shouldEmitUi) setContinuousSilenceSec(silentSecs);
          if (silentSecs >= thresholdSecRef.current && isVoiceActiveRef.current) {
            isVoiceActiveRef.current = false;
            setIsVoiceActive(false);
            syncRecorderPauseState(false);
            appendSilenceGapIfNeeded();
          }
        }

        if (shouldEmitUi) {
          lastUiUpdateTime = now;
          const nextLevels = Array.from({ length: DEFAULT_BARS.length }, (_, idx) => {
            const val = bins[Math.min(bins.length - 1, Math.floor((idx * bins.length) / DEFAULT_BARS.length))] ?? 0;
            const norm = Math.max(0.2, Math.min(1, val / 150));
            return isVoiceActiveRef.current ? norm : 0.16;
          });
          setWaveLevels(nextLevels);
        }
      } else if (shouldEmitUi) {
        lastUiUpdateTime = now;
        if (isVoiceActiveRef.current && !isManualPausedRef.current) {
          const t = now / 170;
          const nextLevels = DEFAULT_BARS.map((base, idx) => {
            const wave = Math.sin(t + idx * 0.55) * 0.24 + Math.cos(t * 0.65 + idx * 0.9) * 0.14;
            return Math.max(0.22, Math.min(1, base * 0.74 + wave));
          });
          setWaveLevels(nextLevels);
        } else {
          setWaveLevels(Array(DEFAULT_BARS.length).fill(0.16));
        }
      }

      rafRef.current = window.requestAnimationFrame(updateWaveFrame);
    };
    rafRef.current = window.requestAnimationFrame(updateWaveFrame);

    // 1s timer tick for total / voice / silence counters & demo transcript stream
    tickIntervalRef.current = window.setInterval(() => {
      if (!isRunningRef.current) return;
      setTotalSec((prev) => prev + 1);

      if (isVoiceActiveRef.current && !isManualPausedRef.current) {
        voiceSecRef.current += 1;
        setVoiceSec(voiceSecRef.current);

        // Emit simulated transcript line every 4s of active voice when Web Speech API hasn't captured real speech
        if (voiceSecRef.current % 4 === 0 && !speechRecRef.current) {
          const scenePhrases = SIMULATED_LIVE_PHRASES_BY_SCENE[sceneRef.current];
          const phrase = scenePhrases[simPhraseIndexRef.current % scenePhrases.length];
          simPhraseIndexRef.current += 1;
          setLiveTranscript((prev) => [
            ...prev,
            {
              id: `sim-speech-${Date.now()}-${simPhraseIndexRef.current}`,
              type: 'speech',
              speaker: phrase.speaker,
              timestamp: formatMmSs(voiceSecRef.current),
              text: phrase.text,
            },
          ]);
        }
      } else {
        silenceSecRef.current += 1;
        setSilenceSec(silenceSecRef.current);
      }
    }, 1000);
  }, [appendSilenceGapIfNeeded, clearNativeListener, stopHardware, syncRecorderPauseState]);

  const toggleSimulatedVad = useCallback(() => {
    if (isManualPausedRef.current || isAndroidNative()) return;
    const next = !isVoiceActiveRef.current;
    isVoiceActiveRef.current = next;
    setIsVoiceActive(next);
    consecutiveSilenceMsRef.current = 0;
    setContinuousSilenceSec(0);
    syncRecorderPauseState(next);
    if (!next) {
      appendSilenceGapIfNeeded();
    }
  }, [appendSilenceGapIfNeeded, syncRecorderPauseState]);

  const toggleManualPause = useCallback(() => {
    const nextManual = !isManualPausedRef.current;
    isManualPausedRef.current = nextManual;
    setIsManualPaused(nextManual);
    if (isAndroidNative()) {
      void toggleNativeManualPause();
      return;
    }
    syncRecorderPauseState(!nextManual && isVoiceActiveRef.current);
  }, [syncRecorderPauseState]);

  const finishRecording = useCallback(async () => {
    if (isAndroidNative()) {
      isRunningRef.current = false;
      const nativeRes = await stopNativeRecording();
      await clearNativeListener();
      micActiveRef.current = false;
      setMicActive(false);
      return {
        voiceDurationSec: nativeRes.voiceSec || voiceSecRef.current,
        silenceSkippedSec: nativeRes.silenceSec || silenceSecRef.current,
        liveTranscript,
        audioUrl: nativeRes.audioUrl,
      };
    }

    const audioUrl = await stopHardware();
    return {
      voiceDurationSec: voiceSecRef.current,
      silenceSkippedSec: silenceSecRef.current,
      liveTranscript,
      audioUrl,
    };
  }, [clearNativeListener, liveTranscript, stopHardware]);

  const discardRecording = useCallback(async () => {
    if (isAndroidNative()) {
      isRunningRef.current = false;
      await discardNativeRecording();
      await clearNativeListener();
      micActiveRef.current = false;
      setMicActive(false);
      return;
    }
    await stopHardware();
  }, [clearNativeListener, stopHardware]);

  useEffect(() => {
    return () => {
      void clearNativeListener();
      stopHardware();
    };
  }, [clearNativeListener, stopHardware]);

  const vadMode: VadMode = isManualPaused
    ? 'manual-paused'
    : isVoiceActive
      ? 'voice'
      : 'auto-paused';

  return {
    totalSec,
    voiceSec,
    silenceSec,
    vadMode,
    isManualPaused,
    isVoiceActive,
    micActive,
    waveLevels,
    liveTranscript,
    interimText,
    continuousSilenceSec,
    start,
    toggleSimulatedVad,
    toggleManualPause,
    finishRecording,
    discardRecording,
  };
}
