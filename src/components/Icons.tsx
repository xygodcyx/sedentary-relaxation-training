import type { ZoneId } from '../types/game';

interface IconProps {
  size?: number;
  className?: string;
}

export function ZoneIcon({ zone, size = 20 }: { zone: ZoneId; size?: number }) {
  switch (zone) {
    case 'neck':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">
          <circle cx="12" cy="7" r="4" />
          <path d="M9 11v4l-4 3v3h14v-3l-4-3v-4" />
          <path d="M3 7h3M18 7h3" />
        </svg>
      );
    case 'shoulder':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">
          <path d="M3 14l4-4h10l4 4" />
          <path d="M7 10v9M17 10v9" />
          <path d="M6 4v4m0 0l-2-2m2 2l2-2M18 4v4m0 0l-2-2m2 2l2-2" />
        </svg>
      );
    case 'wrist':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">
          <path d="M6 12V6M9.5 11V4M13 11V5M16.5 12V7" />
          <path d="M6 12v4a4 4 0 0 0 4 4h3a4 4 0 0 0 4-4v-4h2v2" />
        </svg>
      );
    case 'spine':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">
          <rect x="9" y="3" width="6" height="3.5" />
          <rect x="8.5" y="9" width="7" height="3.5" />
          <rect x="8" y="15" width="8" height="3.5" />
          <path d="M12 6.5V9M12 12.5V15M12 18.5V21" />
        </svg>
      );
    case 'breath':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" />
          <circle cx="12" cy="12" r="3" />
          <path d="M12 4v2M20 12h-2M12 20v-2M4 12h2" />
        </svg>
      );
  }
}

export function TrophyIcon({ size = 18, className }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" aria-hidden="true">
      <path d="M6 4h12v5a6 6 0 0 1-12 0V4Z" />
      <path d="M6 6H3v3a3 3 0 0 0 3 3M18 6h3v3a3 3 0 0 1-3 3" />
      <path d="M12 15v5M8 20h8" />
    </svg>
  );
}

export function SoundIcon({ enabled, size = 18 }: { enabled: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" aria-hidden="true">
      <path d="M4 9h4l5-4v14l-5-4H4V9Z" />
      {enabled ? (
        <>
          <path d="M17 9a4 4 0 0 1 0 6" />
          <path d="M19.5 6.5a8 8 0 0 1 0 11" />
        </>
      ) : (
        <path d="M16 9l5 6M21 9l-5 6" />
      )}
    </svg>
  );
}

export function ArrowLeftIcon({ size = 18, className }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" aria-hidden="true">
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  );
}

export function CheckIcon({ size = 16, className }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" aria-hidden="true">
      <path d="M4 12.5l5 5L20 6.5" />
    </svg>
  );
}

export function ShareIcon({ size = 18, className }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" aria-hidden="true">
      <path d="M12 15V4M8 8l4-4 4 4" />
      <path d="M4 14v6h16v-6" />
    </svg>
  );
}

export function RefreshIcon({ size = 16, className }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" aria-hidden="true">
      <path d="M20 12a8 8 0 1 1-2.3-5.6L20 9" />
      <path d="M20 4v5h-5" />
    </svg>
  );
}

export function ClockIcon({ size = 16, className }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export function VoiceIcon({ enabled, size = 16 }: { enabled: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" />
      <path d="M5 11a7 7 0 0 0 14 0" />
      <path d="M12 18v3M8 21h8" />
      {!enabled && <path d="M4 4l16 16" />}
    </svg>
  );
}

export function PauseIcon({ size = 16, className }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" aria-hidden="true">
      <rect x="6" y="4" width="4" height="16" fill="currentColor" />
      <rect x="14" y="4" width="4" height="16" fill="currentColor" />
    </svg>
  );
}

export function PlayIcon({ size = 16, className }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" aria-hidden="true">
      <path d="M7 4l13 8-13 8V4Z" fill="currentColor" />
    </svg>
  );
}

export function SkipIcon({ size = 16, className }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" aria-hidden="true">
      <path d="M5 5l10 7-10 7V5Z" fill="currentColor" />
      <path d="M19 5v14" />
    </svg>
  );
}
