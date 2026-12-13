import { useCallback, useEffect, useRef, useState } from 'react';
import { HomeView } from './components/HomeView';
import { MinutesView } from './components/MinutesView';
import { PermissionsView } from './components/PermissionsView';
import { ProcessingView } from './components/ProcessingView';
import { RecordingView } from './components/RecordingView';
import { SettingsView } from './components/SettingsView';
import { ShortAlertModal } from './components/ShortAlertModal';
import { INITIAL_MEETINGS, buildMeetingFromSession } from './data/initialMeetings';
import { useVoiceRecorder } from './hooks/useVoiceRecorder';
import {
  getNativePermissionsStatus,
  isAndroidNative,
  mergeNativePermissions,
  requestNativePermission,
} from './native/androidRecorderBridge';
import { Meeting, PermissionsState, RecordingScene, ViewName } from './types';

const STORAGE_KEYS = {
  meetings: 'shengji_meetings_v2',
  legacyMeetings: 'shengji_meetings_v1',
  threshold: 'shengji_threshold_sec_v1',
  permissions: 'shengji_permissions_v1',
  scene: 'shengji_scene_v1',
  pocketDenoise: 'shengji_pocket_denoise_v1',
  backgroundKeepAlive: 'shengji_bg_keepalive_v1',
};

const VALID_SCENES: RecordingScene[] = ['pocket', 'meeting', 'casual'];

function normalizeMeetings(rawList: unknown): Meeting[] {
  if (!Array.isArray(rawList) || rawList.length === 0) return INITIAL_MEETINGS;
  const normalized = rawList
    .filter((item): item is Partial<Meeting> & { id: string } => Boolean(item && typeof item === 'object' && 'id' in item))
    .map((m) => ({
      ...(m as Meeting),
      scene: VALID_SCENES.includes(m.scene as RecordingScene) ? (m.scene as RecordingScene) : 'meeting',
    }));
  if (normalized.length === 0) return INITIAL_MEETINGS;
  return normalized;
}

function loadInitialMeetings(): Meeting[] {
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEYS.meetings);
    if (rawV2) {
      return normalizeMeetings(JSON.parse(rawV2));
    }
    const rawV1 = localStorage.getItem(STORAGE_KEYS.legacyMeetings);
    if (rawV1) {
      const legacy = normalizeMeetings(JSON.parse(rawV1));
      const pocketSample = INITIAL_MEETINGS[0];
      const hasPocket = legacy.some((m) => m.id === pocketSample.id);
      return hasPocket ? legacy : [pocketSample, ...legacy];
    }
    return INITIAL_MEETINGS;
  } catch {
    return INITIAL_MEETINGS;
  }
}

function loadInitialScene(): RecordingScene {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.scene) as RecordingScene | null;
    return raw && VALID_SCENES.includes(raw) ? raw : 'pocket';
  } catch {
    return 'pocket';
  }
}

function loadInitialBoolean(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return fallback;
  } catch {
    return fallback;
  }
}

function loadInitialThreshold(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.threshold);
    const num = Number(raw);
    return [3, 5, 8, 12].includes(num) ? num : 5;
  } catch {
    return 5;
  }
}

function loadInitialPermissions(): PermissionsState {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.permissions);
    if (!raw) {
      return { mic: 'granted', notification: 'pending', battery: 'pending' };
    }
    return JSON.parse(raw) as PermissionsState;
  } catch {
    return { mic: 'granted', notification: 'pending', battery: 'pending' };
  }
}

export default function App() {
  const [currentView, setCurrentView] = useState<ViewName>('home');
  const [prevView, setPrevView] = useState<ViewName>('home');
  const [selectedScene, setSelectedScene] = useState<RecordingScene>(loadInitialScene);
  const [thresholdSec, setThresholdSec] = useState<number>(loadInitialThreshold);
  const [pocketDenoiseEnabled, setPocketDenoiseEnabled] = useState<boolean>(() =>
    loadInitialBoolean(STORAGE_KEYS.pocketDenoise, true)
  );
  const [backgroundKeepAliveEnabled, setBackgroundKeepAliveEnabled] = useState<boolean>(() =>
    loadInitialBoolean(STORAGE_KEYS.backgroundKeepAlive, true)
  );
  const [meetings, setMeetings] = useState<Meeting[]>(loadInitialMeetings);
  const [activeMeetingId, setActiveMeetingId] = useState<string>(
    () => loadInitialMeetings()[0]?.id ?? INITIAL_MEETINGS[0].id
  );
  const [permissions, setPermissions] = useState<PermissionsState>(loadInitialPermissions);
  const [isRecordingSession, setIsRecordingSession] = useState(false);
  const [shortAlertOpen, setShortAlertOpen] = useState(false);

  const [procPercent, setProcPercent] = useState(25);
  const [step1Status, setStep1Status] = useState('处理中...');
  const [step2Status, setStep2Status] = useState('等待中');
  const [step3Status, setStep3Status] = useState('等待中');
  const processingTimersRef = useRef<number[]>([]);

  const recorder = useVoiceRecorder({
    thresholdSec,
    scene: selectedScene,
    pocketDenoiseEnabled,
  });

  useEffect(() => {
    try {
      const serializable = meetings.map(({ audioUrl: _omit, ...rest }) => rest);
      localStorage.setItem(STORAGE_KEYS.meetings, JSON.stringify(serializable));
    } catch {
      // Ignore quota errors
    }
  }, [meetings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.scene, selectedScene);
    } catch {
      // Ignore quota errors
    }
  }, [selectedScene]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.threshold, String(thresholdSec));
    } catch {
      // Ignore quota errors
    }
  }, [thresholdSec]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.pocketDenoise, String(pocketDenoiseEnabled));
    } catch {
      // Ignore quota errors
    }
  }, [pocketDenoiseEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.backgroundKeepAlive, String(backgroundKeepAliveEnabled));
    } catch {
      // Ignore quota errors
    }
  }, [backgroundKeepAliveEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.permissions, JSON.stringify(permissions));
    } catch {
      // Ignore quota errors
    }
  }, [permissions]);

  // Sync live Android OS runtime permissions (mic, notification, battery exemption) inside APK
  useEffect(() => {
    if (!isAndroidNative()) return;

    const refreshNativePermissions = () => {
      void getNativePermissionsStatus()
        .then((nativeStatus) => {
          if (nativeStatus) {
            setPermissions((prev) => mergeNativePermissions(prev, nativeStatus));
          }
        })
        .catch(() => {});
    };

    refreshNativePermissions();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshNativePermissions();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const navigateTo = useCallback(
    (next: ViewName) => {
      if (next !== currentView) {
        setPrevView(currentView);
        setCurrentView(next);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [currentView]
  );

  const handleStartRecording = useCallback(() => {
    setShortAlertOpen(false);
    setIsRecordingSession(true);
    navigateTo('recording');
    void recorder.start();
  }, [navigateTo, recorder]);

  const runProcessingFlow = useCallback(async () => {
    processingTimersRef.current.forEach((id) => window.clearTimeout(id));
    processingTimersRef.current = [];

    const sessionResult = await recorder.finishRecording();
    setIsRecordingSession(false);

    const newMeeting = buildMeetingFromSession({
      ...sessionResult,
      scene: selectedScene,
    });

    setProcPercent(25);
    setStep1Status('处理中...');
    setStep2Status('等待中');
    setStep3Status('等待中');
    navigateTo('processing');

    const t1 = window.setTimeout(() => {
      setProcPercent(68);
      setStep1Status('已完成');
      setStep2Status('校对中...');
    }, 800);

    const t2 = window.setTimeout(() => {
      setProcPercent(100);
      setStep2Status('已完成');
      setStep3Status('已完成');
    }, 1600);

    const t3 = window.setTimeout(() => {
      setMeetings((prev) => [newMeeting, ...prev]);
      setActiveMeetingId(newMeeting.id);
      navigateTo('minutes');
    }, 2200);

    processingTimersRef.current = [t1, t2, t3];
  }, [navigateTo, recorder, selectedScene]);

  useEffect(() => {
    return () => {
      processingTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const handleRequestEndRecording = useCallback(() => {
    if (recorder.voiceSec < 5) {
      setShortAlertOpen(true);
    } else {
      void runProcessingFlow();
    }
  }, [recorder.voiceSec, runProcessingFlow]);

  const handleDiscardRecording = useCallback(async () => {
    setShortAlertOpen(false);
    setIsRecordingSession(false);
    await recorder.discardRecording();
    navigateTo('home');
  }, [navigateTo, recorder]);

  const handleOpenMeeting = useCallback(
    (meetingId: string) => {
      setActiveMeetingId(meetingId);
      navigateTo('minutes');
    },
    [navigateTo]
  );

  const handleToggleTodo = useCallback((meetingId: string, todoId: string) => {
    setMeetings((prev) =>
      prev.map((m) =>
        m.id !== meetingId
          ? m
          : {
              ...m,
              todos: m.todos.map((t) => (t.id === todoId ? { ...t, done: !t.done } : t)),
            }
      )
    );
  }, []);

  const handleTogglePermission = useCallback((key: keyof PermissionsState) => {
    if (isAndroidNative()) {
      void requestNativePermission(key)
        .then((nativeStatus) => {
          if (nativeStatus) {
            setPermissions((prev) => mergeNativePermissions(prev, nativeStatus));
          }
        })
        .catch(() => {});
      return;
    }

    setPermissions((prev) => ({
      ...prev,
      [key]: prev[key] === 'granted' ? 'pending' : 'granted',
    }));
  }, []);

  const activeMeeting =
    meetings.find((m) => m.id === activeMeetingId) ?? meetings[0] ?? INITIAL_MEETINGS[0];

  return (
    <div className="relative min-h-screen w-full max-w-5xl mx-auto flex flex-col">
      <div key={currentView} className="animate-view-enter flex-1 flex flex-col">
        {currentView === 'home' && (
          <HomeView
            selectedScene={selectedScene}
            onSelectScene={setSelectedScene}
            thresholdSec={thresholdSec}
            meetings={meetings}
            isRecordingInBackground={isRecordingSession}
            onStartRecording={handleStartRecording}
            onResumeRecording={() => navigateTo('recording')}
            onOpenMeeting={handleOpenMeeting}
            onNavigate={navigateTo}
          />
        )}

        {currentView === 'recording' && (
          <RecordingView
            scene={selectedScene}
            pocketDenoiseEnabled={pocketDenoiseEnabled}
            backgroundKeepAliveEnabled={backgroundKeepAliveEnabled}
            backgroundKeepAliveReady={
              permissions.notification === 'granted' && permissions.battery === 'granted'
            }
            thresholdSec={thresholdSec}
            totalSec={recorder.totalSec}
            voiceSec={recorder.voiceSec}
            silenceSec={recorder.silenceSec}
            vadMode={recorder.vadMode}
            isManualPaused={recorder.isManualPaused}
            micActive={recorder.micActive}
            waveLevels={recorder.waveLevels}
            liveTranscript={recorder.liveTranscript}
            interimText={recorder.interimText}
            continuousSilenceSec={recorder.continuousSilenceSec}
            onCollapseToHome={() => navigateTo('home')}
            onNavigate={navigateTo}
            onToggleSimVad={recorder.toggleSimulatedVad}
            onToggleManualPause={recorder.toggleManualPause}
            onRequestEnd={handleRequestEndRecording}
          />
        )}

        {currentView === 'processing' && (
          <ProcessingView
            percent={procPercent}
            step1Status={step1Status}
            step2Status={step2Status}
            step3Status={step3Status}
          />
        )}

        {currentView === 'minutes' && (
          <MinutesView
            meeting={activeMeeting}
            onBack={() => navigateTo('home')}
            onToggleTodo={handleToggleTodo}
          />
        )}

        {currentView === 'settings' && (
          <SettingsView
            thresholdSec={thresholdSec}
            pocketDenoiseEnabled={pocketDenoiseEnabled}
            backgroundKeepAliveEnabled={backgroundKeepAliveEnabled}
            onChangeThreshold={setThresholdSec}
            onTogglePocketDenoise={() => setPocketDenoiseEnabled((prev) => !prev)}
            onToggleBackgroundKeepAlive={() => setBackgroundKeepAliveEnabled((prev) => !prev)}
            onBack={() => navigateTo(prevView === 'recording' ? 'recording' : 'home')}
          />
        )}

        {currentView === 'permissions' && (
          <PermissionsView
            permissions={permissions}
            onTogglePermission={handleTogglePermission}
            onBack={() => navigateTo(prevView === 'recording' ? 'recording' : 'home')}
          />
        )}
      </div>

      <ShortAlertModal
        open={shortAlertOpen}
        onContinue={() => setShortAlertOpen(false)}
        onSaveAnyway={() => {
          setShortAlertOpen(false);
          void runProcessingFlow();
        }}
        onDiscard={() => void handleDiscardRecording()}
      />
    </div>
  );
}
