import { blendLightingScalar, type LightingWeights } from './roomLightingLogic';

export interface FormattedDeskClock {
  hours: string;
  minutes: string;
  seconds: string;
  period: '' | 'AM' | 'PM';
  colonVisible: boolean;
  hour12: boolean;
  timeZone: string | undefined;
  /** Compact canonical key used to skip redundant canvas redraws. */
  tickKey: string;
}

export interface DeskClockLighting {
  screenEmissiveIntensity: number;
  screenOpacity: number;
  glassRoughness: number;
  glassReflectivity: number;
}

/**
 * Automatically detects the visitor's IANA timezone via Intl.DateTimeFormat.
 * Returns undefined if unavailable so callers fall back to device local system time.
 */
export function detectVisitorTimezone(): string | undefined {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz && typeof tz === 'string' && tz.trim().length > 0 ? tz : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Detects the visitor's preferred browser locale for natural 12h / 24h formatting.
 */
export function detectVisitorLocale(): string | undefined {
  try {
    if (typeof navigator !== 'undefined' && navigator.language) {
      return navigator.language;
    }
    const loc = Intl.DateTimeFormat().resolvedOptions().locale;
    return loc && loc.trim().length > 0 ? loc : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Determines whether the given locale naturally displays a 12-hour or 24-hour clock.
 */
export function resolveClockHour12(locale?: string): boolean {
  try {
    const probe = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions();
    if (typeof probe.hour12 === 'boolean') {
      return probe.hour12;
    }
    if (probe.hourCycle) {
      return probe.hourCycle === 'h11' || probe.hourCycle === 'h12';
    }
  } catch {
    // Fall back safely below
  }
  return true;
}

/**
 * Formats a Date into local clock digits using the visitor's timezone & locale.
 * Handles DST changes, half-hour offsets, and 12h/24h preferences automatically.
 * Gracefully falls back to device local system time if Intl timezone formatting fails.
 */
export function formatVisitorLocalClock(
  date: Date,
  options?: {
    timeZone?: string;
    locale?: string;
    hour12?: boolean;
  }
): FormattedDeskClock {
  const locale = options?.locale ?? detectVisitorLocale();
  const timeZone = options?.timeZone;
  const hour12 = options?.hour12 ?? true;
  const colonVisible = date.getSeconds() % 2 === 0;

  try {
    const formatter = new Intl.DateTimeFormat(locale, {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12,
    });
    const parts = formatter.formatToParts(date);
    let hours = '';
    let minutes = '';
    let seconds = '';
    let periodRaw = '';

    for (const part of parts) {
      if (part.type === 'hour') hours = part.value;
      else if (part.type === 'minute') minutes = part.value;
      else if (part.type === 'second') seconds = part.value;
      else if (part.type === 'dayPeriod') periodRaw = part.value;
    }

    if (hours && minutes && seconds) {
      // Normalize locale variations (e.g. "00" -> "12" in h11/midnight, "24" -> "00" in 24h, "a.m." -> "AM")
      if (hour12 && (hours === '00' || hours === '0')) hours = '12';
      if (!hour12 && hours === '24') hours = '00';
      const upperPeriod = periodRaw.replace(/[^a-zA-Z]/g, '').toUpperCase();
      let period: '' | 'AM' | 'PM' = '';
      if (hour12) {
        if (upperPeriod.startsWith('P')) period = 'PM';
        else if (upperPeriod.startsWith('A')) period = 'AM';
        else {
          // Derive AM/PM cleanly via 24h hour if locale omitted dayPeriod text
          const h24Str = new Intl.DateTimeFormat('en-US', {
            timeZone,
            hour: 'numeric',
            hour12: false,
          }).format(date);
          const h24Num = parseInt(h24Str, 10) % 24;
          period = h24Num >= 12 ? 'PM' : 'AM';
        }
      }

      return {
        hours: hours.padStart(2, '0'),
        minutes: minutes.padStart(2, '0'),
        seconds: seconds.padStart(2, '0'),
        period,
        colonVisible,
        hour12,
        timeZone,
        tickKey: `${hours}:${minutes}:${seconds}:${period}:${colonVisible ? 1 : 0}`,
      };
    }
  } catch {
    // Graceful fallback to device local system time
  }

  const rawH = date.getHours();
  const m = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  if (hour12) {
    const period: 'AM' | 'PM' = rawH >= 12 ? 'PM' : 'AM';
    const h12 = rawH % 12 === 0 ? 12 : rawH % 12;
    const hStr = String(h12).padStart(2, '0');
    return {
      hours: hStr,
      minutes: m,
      seconds: s,
      period,
      colonVisible,
      hour12: true,
      timeZone: undefined,
      tickKey: `${hStr}:${m}:${s}:${period}:${colonVisible ? 1 : 0}`,
    };
  }

  const h24 = String(rawH).padStart(2, '0');
  return {
    hours: h24,
    minutes: m,
    seconds: s,
    period: '',
    colonVisible,
    hour12: false,
    timeZone: undefined,
    tickKey: `${h24}:${m}:${s}::${colonVisible ? 1 : 0}`,
  };
}

/**
 * Computes subtle display brightness adaptation across Day, Evening, and Night lamp states.
 */
export function getDeskClockDisplayLighting(weights: LightingWeights): DeskClockLighting {
  return {
    screenEmissiveIntensity: blendLightingScalar(1.38, 1.56, 1.68, weights),
    screenOpacity: blendLightingScalar(1.0, 0.99, 0.98, weights),
    glassRoughness: blendLightingScalar(0.12, 0.1, 0.08, weights),
    glassReflectivity: blendLightingScalar(0.32, 0.24, 0.18, weights),
  };
}
