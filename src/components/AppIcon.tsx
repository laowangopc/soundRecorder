import type { ComponentType } from 'react';
import {
  ArrowLeft,
  AudioLines,
  BarChart3,
  BatteryCharging,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Ear,
  FileSpreadsheet,
  FileText,
  Lightbulb,
  ListChecks,
  Loader2,
  Mic,
  MicOff,
  Pause,
  PauseCircle,
  Play,
  Radio,
  ShieldCheck,
  Shirt,
  SlidersHorizontal,
  Sparkles,
  StopCircle,
  Subtitles,
  Timer,
  Users,
} from 'lucide-react';

interface IconSvgProps {
  className?: string;
  size?: number;
  strokeWidth?: number;
  'aria-hidden'?: boolean;
}

const ICON_MAP: Record<string, ComponentType<IconSvgProps>> = {
  graphic_eq: AudioLines,
  shield_lock: ShieldCheck,
  verified_user: ShieldCheck,
  tune: SlidersHorizontal,
  checkroom: Shirt,
  groups: Users,
  record_voice_over: Radio,
  hearing: Ear,
  mic: Mic,
  mic_none: Mic,
  voice_over_off: MicOff,
  chevron_right: ChevronRight,
  keyboard_arrow_down: ChevronDown,
  expand_more: ChevronDown,
  arrow_back: ArrowLeft,
  pause_circle: PauseCircle,
  pause: Pause,
  play_arrow: Play,
  stop_circle: StopCircle,
  notifications_active: BellRing,
  subtitles: Subtitles,
  content_copy: Copy,
  check: Check,
  check_circle: CheckCircle2,
  download: Download,
  progress_activity: Loader2,
  description: FileText,
  picture_as_pdf: FileSpreadsheet,
  lightbulb: Lightbulb,
  task_alt: ListChecks,
  analytics: BarChart3,
  auto_awesome: Sparkles,
  timer: Timer,
  battery_charging_full: BatteryCharging,
};

interface AppIconProps {
  name: string;
  size?: number;
  className?: string;
  strokeWidth?: number;
}

export function AppIcon({ name, size = 20, className = '', strokeWidth = 2 }: AppIconProps) {
  const Icon = ICON_MAP[name] ?? AudioLines;
  const extraClass = name === 'progress_activity' ? `animate-spin ${className}` : className;
  return <Icon size={size} strokeWidth={strokeWidth} className={`shrink-0 ${extraClass}`} aria-hidden={true} />;
}
