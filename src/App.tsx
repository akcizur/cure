import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, FormEvent, KeyboardEvent } from 'react';

type Phosphor = 'GREEN' | 'AMBER' | 'WHITE';
type Language = 'ENGLISH' | 'CZECH';
type Screen = 'main' | 'vcr' | 'feature' | 'clock' | 'channel' | 'language';
type ClockFormat = '24H' | '12H';
type TapeLength = 'E-180' | 'E-240';
type CounterDisplay = 'TAPE' | 'CLOCK';
type ChannelSource = 'ANTENNA' | 'CABLE';
type Transport = 'STOP' | 'PLAY' | 'PAUSE' | 'REWIND' | 'FAST FORWARD';

type Preferences = {
  phosphor: Phosphor;
  language: Language;
  vcr: {
    autoPlay: boolean;
    autoRewind: boolean;
    repeatPlay: boolean;
    tapeLength: TapeLength;
    counterDisplay: CounterDisplay;
  };
  feature: {
    blueBack: boolean;
    osdDisplay: boolean;
    autoPowerOff: boolean;
    childLock: boolean;
    demoMode: boolean;
  };
  clock: {
    display: boolean;
    format: ClockFormat;
    offsetMs: number;
  };
  channel: {
    source: ChannelSource;
    channels: boolean[];
  };
};

type MenuRow = { label: string; key: string };
type ShellStyle = CSSProperties & {
  '--phosphor': string;
  '--phosphor-dim': string;
  '--phosphor-bright': string;
  '--phosphor-glow': string;
};
type PhosphorButtonStyle = CSSProperties & {
  '--button-color': string;
  '--button-glow': string;
};

type PhosphorConfig = {
  primary: string;
  dim: string;
  bright: string;
  glow: string;
  label: string;
};

const PHOSPHORS: Record<Phosphor, PhosphorConfig> = {
  GREEN: {
    primary: '#00FF41',
    dim: '#008F2B',
    bright: '#B6FFB6',
    glow: '0 0 8px #00FF41, 0 0 22px rgba(0,255,65,0.45)',
    label: 'ZELENÝ',
  },
  AMBER: {
    primary: '#FFB000',
    dim: '#8A5A00',
    bright: '#FFE9A8',
    glow: '0 0 8px #FFB000, 0 0 22px rgba(255,157,0,0.45)',
    label: 'ORANŽOVÝ',
  },
  WHITE: {
    primary: '#E8FFE8',
    dim: '#8AA88A',
    bright: '#FFFFFF',
    glow: '0 0 8px #E8FFE8, 0 0 22px rgba(232,255,232,0.4)',
    label: 'BÍLÝ',
  },
};

const PHOSPHOR_KEYS = Object.keys(PHOSPHORS) as Phosphor[];
const STORAGE_KEY = 'vhs-menu-preferences-v2';
const LEGACY_STORAGE_KEY = 'vhs-menu-phosphor-v1';

const INITIAL_LOG = [
  'LOADING VCR.SYS... OK',
  'MEMORY CHECK: 640K OK',
  'Napis HELP pro seznam prikazu.',
];

const DEFAULT_PREFERENCES: Preferences = {
  phosphor: 'GREEN',
  language: 'ENGLISH',
  vcr: {
    autoPlay: false,
    autoRewind: true,
    repeatPlay: false,
    tapeLength: 'E-180',
    counterDisplay: 'TAPE',
  },
  feature: {
    blueBack: false,
    osdDisplay: true,
    autoPowerOff: false,
    childLock: false,
    demoMode: false,
  },
  clock: {
    display: true,
    format: '24H',
    offsetMs: 0,
  },
  channel: {
    source: 'ANTENNA',
    channels: [true, true, false, true, false, false, true, false],
  },
};

const COPY = {
  ENGLISH: {
    main: [
      'SET UP VCR',
      'SET UP FEATURE',
      'SET CLOCK',
      'SET UP CHANNEL',
      'IDIOMA/LANGUE:ENGLISH',
    ],
    headings: {
      main: 'MENU',
      vcr: 'SET UP VCR',
      feature: 'SET UP FEATURE',
      clock: 'SET CLOCK',
      channel: 'SET UP CHANNEL',
      language: 'IDIOMA/LANGUE',
    },
    select: 'SELECT: [↑] [↓] KEY | SET: [ENTER] KEY | BACK: [ESC] KEY',
    history: 'HISTORY: [↑] [↓] IN LINE  •  ESC = MENU',
    on: 'ON',
    off: 'OFF',
    back: 'MAIN MENU',
  },
  CZECH: {
    main: [
      'NASTAVENÍ VCR',
      'NASTAVENÍ FUNKCÍ',
      'NASTAVENÍ HODIN',
      'NASTAVENÍ KANÁLŮ',
      'JAZYK: ČEŠTINA',
    ],
    headings: {
      main: 'NABÍDKA',
      vcr: 'NASTAVENÍ VCR',
      feature: 'NASTAVENÍ FUNKCÍ',
      clock: 'NASTAVENÍ HODIN',
      channel: 'NASTAVENÍ KANÁLŮ',
      language: 'JAZYK',
    },
    select: 'VÝBĚR: [↑] [↓] | POTVRDIT: [ENTER] | ZPĚT: [ESC]',
    history: 'HISTORIE: [↑] [↓] V ŘÁDKU  •  ESC = MENU',
    on: 'ZAP',
    off: 'VYP',
    back: 'HLAVNÍ MENU',
  },
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readPreferences(): Preferences {
  const defaults = DEFAULT_PREFERENCES;
  if (typeof window === 'undefined') return defaults;

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      const legacyPhosphor = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyPhosphor && PHOSPHOR_KEYS.includes(legacyPhosphor as Phosphor)) {
        return { ...defaults, phosphor: legacyPhosphor as Phosphor };
      }
      return defaults;
    }

    const parsed: unknown = JSON.parse(stored);
    if (!isRecord(parsed)) return defaults;
    const vcr = isRecord(parsed.vcr) ? parsed.vcr : {};
    const feature = isRecord(parsed.feature) ? parsed.feature : {};
    const clock = isRecord(parsed.clock) ? parsed.clock : {};
    const channel = isRecord(parsed.channel) ? parsed.channel : {};
    const savedChannels = Array.isArray(channel.channels) ? channel.channels : [];

    return {
      phosphor: PHOSPHOR_KEYS.includes(parsed.phosphor as Phosphor)
        ? parsed.phosphor as Phosphor
        : defaults.phosphor,
      language: parsed.language === 'CZECH' ? 'CZECH' : 'ENGLISH',
      vcr: {
        autoPlay: typeof vcr.autoPlay === 'boolean' ? vcr.autoPlay : defaults.vcr.autoPlay,
        autoRewind: typeof vcr.autoRewind === 'boolean' ? vcr.autoRewind : defaults.vcr.autoRewind,
        repeatPlay: typeof vcr.repeatPlay === 'boolean' ? vcr.repeatPlay : defaults.vcr.repeatPlay,
        tapeLength: vcr.tapeLength === 'E-240' ? 'E-240' : 'E-180',
        counterDisplay: vcr.counterDisplay === 'CLOCK' ? 'CLOCK' : 'TAPE',
      },
      feature: {
        blueBack: typeof feature.blueBack === 'boolean' ? feature.blueBack : defaults.feature.blueBack,
        osdDisplay: typeof feature.osdDisplay === 'boolean' ? feature.osdDisplay : defaults.feature.osdDisplay,
        autoPowerOff: typeof feature.autoPowerOff === 'boolean' ? feature.autoPowerOff : defaults.feature.autoPowerOff,
        childLock: typeof feature.childLock === 'boolean' ? feature.childLock : defaults.feature.childLock,
        demoMode: typeof feature.demoMode === 'boolean' ? feature.demoMode : defaults.feature.demoMode,
      },
      clock: {
        display: typeof clock.display === 'boolean' ? clock.display : defaults.clock.display,
        format: clock.format === '12H' ? '12H' : '24H',
        offsetMs: typeof clock.offsetMs === 'number' && Number.isFinite(clock.offsetMs)
          ? clock.offsetMs
          : defaults.clock.offsetMs,
      },
      channel: {
        source: channel.source === 'CABLE' ? 'CABLE' : 'ANTENNA',
        channels: Array.from({ length: 8 }, (_, index) =>
          typeof savedChannels[index] === 'boolean'
            ? savedChannels[index] as boolean
            : defaults.channel.channels[index],
        ),
      },
    };
  } catch {
    return defaults;
  }
}

function normalizeCommand(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim()
    .replace(/\s+/g, ' ');
}

function formatClock(date: Date, format: ClockFormat) {
  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: format === '12H',
  });
}

function formatDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getMainScreen(index: number): Screen {
  return (['vcr', 'feature', 'clock', 'channel', 'language'] as const)[index] ?? 'main';
}

function getRows(screen: Screen, preferences: Preferences, now: Date): MenuRow[] {
  const copy = COPY[preferences.language];
  const onOff = (value: boolean) => value ? copy.on : copy.off;

  if (screen === 'main') {
    return copy.main.map((label, index) => ({ label, key: `OPEN_${getMainScreen(index).toUpperCase()}` }));
  }

  if (screen === 'vcr') {
    return [
      { label: `${preferences.language === 'CZECH' ? 'AUTO PŘEHRÁVÁNÍ' : 'AUTO PLAY'}: ${onOff(preferences.vcr.autoPlay)}`, key: 'VCR_AUTO_PLAY' },
      { label: `${preferences.language === 'CZECH' ? 'AUTO PŘEVINUTÍ' : 'AUTO REWIND'}: ${onOff(preferences.vcr.autoRewind)}`, key: 'VCR_AUTO_REWIND' },
      { label: `${preferences.language === 'CZECH' ? 'OPAKOVAT PŘEHRÁVÁNÍ' : 'REPEAT PLAY'}: ${onOff(preferences.vcr.repeatPlay)}`, key: 'VCR_REPEAT_PLAY' },
      { label: `${preferences.language === 'CZECH' ? 'DÉLKA KAZETY' : 'TAPE LENGTH'}: ${preferences.vcr.tapeLength}`, key: 'VCR_TAPE_LENGTH' },
      { label: `${preferences.language === 'CZECH' ? 'ZOBRAZENÍ POČÍTADLA' : 'COUNTER DISPLAY'}: ${preferences.vcr.counterDisplay}`, key: 'VCR_COUNTER_DISPLAY' },
    ];
  }

  if (screen === 'feature') {
    return [
      { label: `${preferences.language === 'CZECH' ? 'MODRÉ POZADÍ' : 'BLUE BACK'}: ${onOff(preferences.feature.blueBack)}`, key: 'FEATURE_BLUE_BACK' },
      { label: `${preferences.language === 'CZECH' ? 'ZOBRAZENÍ OSD' : 'OSD DISPLAY'}: ${onOff(preferences.feature.osdDisplay)}`, key: 'FEATURE_OSD' },
      { label: `${preferences.language === 'CZECH' ? 'AUTOMATICKÉ VYPNUTÍ' : 'AUTO POWER OFF'}: ${onOff(preferences.feature.autoPowerOff)}`, key: 'FEATURE_AUTO_POWER' },
      { label: `${preferences.language === 'CZECH' ? 'DĚTSKÝ ZÁMEK' : 'CHILD LOCK'}: ${onOff(preferences.feature.childLock)}`, key: 'FEATURE_CHILD_LOCK' },
      { label: `${preferences.language === 'CZECH' ? 'DEMO REŽIM' : 'DEMO MODE'}: ${onOff(preferences.feature.demoMode)}`, key: 'FEATURE_DEMO' },
    ];
  }

  if (screen === 'clock') {
    return [
      { label: `${preferences.language === 'CZECH' ? 'ZOBRAZENÍ HODIN' : 'CLOCK DISPLAY'}: ${onOff(preferences.clock.display)}`, key: 'CLOCK_DISPLAY' },
      { label: `${preferences.language === 'CZECH' ? 'FORMÁT ČASU' : 'TIME FORMAT'}: ${preferences.clock.format}`, key: 'CLOCK_FORMAT' },
      { label: `${preferences.language === 'CZECH' ? 'NASTAVIT ČAS' : 'SET TIME'}: ${formatClock(now, preferences.clock.format)}`, key: 'CLOCK_SET_TIME' },
      { label: `${preferences.language === 'CZECH' ? 'NASTAVIT DATUM' : 'SET DATE'}: ${formatDate(now)}`, key: 'CLOCK_SET_DATE' },
    ];
  }

  if (screen === 'channel') {
    const rows: MenuRow[] = [
      { label: `${preferences.language === 'CZECH' ? 'ZDROJ SIGNÁLU' : 'INPUT SOURCE'}: ${preferences.channel.source}`, key: 'CHANNEL_SOURCE' },
      { label: preferences.language === 'CZECH' ? 'AUTOMATICKÉ LADĚNÍ: START' : 'AUTO PROGRAM: START', key: 'CHANNEL_SCAN' },
    ];
    preferences.channel.channels.forEach((enabled, index) => {
      const number = String(index + 1).padStart(2, '0');
      const label = preferences.language === 'CZECH' ? `KANÁL ${number}` : `CHANNEL ${number}`;
      rows.push({ label: `${label}: ${onOff(enabled)}`, key: `CHANNEL_${index}` });
    });
    return rows;
  }

  return [
    { label: 'ENGLISH', key: 'LANG_ENGLISH' },
    { label: 'ČEŠTINA', key: 'LANG_CZECH' },
  ];
}

export default function App() {
  const [preferences, setPreferences] = useState<Preferences>(readPreferences);
  const [storageError, setStorageError] = useState(false);
  const [screen, setScreen] = useState<Screen>('main');
  const [menuIndex, setMenuIndex] = useState(0);
  const [executionText, setExecutionText] = useState('');
  const [glitchTop, setGlitchTop] = useState(32);
  const [glitchOn, setGlitchOn] = useState(false);
  const [clockTick, setClockTick] = useState(() => Date.now());
  const [logLines, setLogLines] = useState<string[]>(INITIAL_LOG);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [tapeInserted, setTapeInserted] = useState(true);
  const [transport, setTransport] = useState<Transport>('STOP');

  const draftRef = useRef('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const executeTimer = useRef<number | null>(null);
  const glitchTimer = useRef<number | null>(null);

  const phosphor = preferences.phosphor;
  const ph = PHOSPHORS[phosphor];
  const copy = COPY[preferences.language];
  const effectiveNow = useMemo(
    () => new Date(clockTick + preferences.clock.offsetMs),
    [clockTick, preferences.clock.offsetMs],
  );
  const rows = useMemo(
    () => getRows(screen, preferences, effectiveNow),
    [screen, preferences, effectiveNow],
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [preferences]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setGlitchTop(8 + Math.floor(Math.random() * 76));
      setGlitchOn(true);
      if (glitchTimer.current !== null) window.clearTimeout(glitchTimer.current);
      glitchTimer.current = window.setTimeout(() => setGlitchOn(false), 170);
    }, 2600);

    return () => {
      window.clearInterval(interval);
      if (glitchTimer.current !== null) window.clearTimeout(glitchTimer.current);
    };
  }, []);

  useEffect(() => {
    if (screen !== 'clock') return undefined;
    setClockTick(Date.now());
    const interval = window.setInterval(() => setClockTick(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [screen]);

  useEffect(() => {
    const element = logRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [logLines]);

  useEffect(() => () => {
    if (executeTimer.current !== null) window.clearTimeout(executeTimer.current);
  }, []);

  const appendLog = useCallback((lines: string[]) => {
    setLogLines((previous) => [...previous, ...lines].slice(-120));
  }, []);

  const triggerExecution = useCallback((message: string) => {
    setExecutionText(`> ${message}`);
    if (executeTimer.current !== null) window.clearTimeout(executeTimer.current);
    executeTimer.current = window.setTimeout(() => setExecutionText(''), 1500);
  }, []);

  const openScreen = useCallback((nextScreen: Screen, label: string) => {
    if (nextScreen === 'main') return;
    setScreen(nextScreen);
    setMenuIndex(0);
    triggerExecution(`EXECUTING: ${label}...`);
    appendLog([`> ${label}`, `OPENING ${label}... OK`]);
  }, [appendLog, triggerExecution]);

  const returnToMenu = useCallback((writeLog = true) => {
    setScreen('main');
    setMenuIndex(0);
    setExecutionText('');
    if (writeLog) appendLog(['> MENU', 'MAIN MENU... OK']);
  }, [appendLog]);

  const selectPhosphor = useCallback((next: Phosphor) => {
    setPreferences((current) => ({ ...current, phosphor: next }));
  }, []);

  const focusCommand = useCallback((value: string) => {
    setInput(value);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }, []);

  const runMenuItem = useCallback((index: number) => {
    const row = rows[index];
    if (!row) return;
    setMenuIndex(index);

    const status = (name: string, value: string) => {
      appendLog([`${name}: ${value}... OK`]);
      triggerExecution(`${name}: ${value}`);
    };

    if (row.key.startsWith('OPEN_')) {
      const nextScreen = row.key.replace('OPEN_', '').toLowerCase() as Screen;
      openScreen(nextScreen, row.label);
      return;
    }

    switch (row.key) {
      case 'VCR_AUTO_PLAY': {
        const value = !preferences.vcr.autoPlay;
        setPreferences((current) => ({ ...current, vcr: { ...current.vcr, autoPlay: value } }));
        status('AUTO PLAY', value ? copy.on : copy.off);
        break;
      }
      case 'VCR_AUTO_REWIND': {
        const value = !preferences.vcr.autoRewind;
        setPreferences((current) => ({ ...current, vcr: { ...current.vcr, autoRewind: value } }));
        status('AUTO REWIND', value ? copy.on : copy.off);
        break;
      }
      case 'VCR_REPEAT_PLAY': {
        const value = !preferences.vcr.repeatPlay;
        setPreferences((current) => ({ ...current, vcr: { ...current.vcr, repeatPlay: value } }));
        status('REPEAT PLAY', value ? copy.on : copy.off);
        break;
      }
      case 'VCR_TAPE_LENGTH': {
        const value: TapeLength = preferences.vcr.tapeLength === 'E-180' ? 'E-240' : 'E-180';
        setPreferences((current) => ({ ...current, vcr: { ...current.vcr, tapeLength: value } }));
        status('TAPE LENGTH', value);
        break;
      }
      case 'VCR_COUNTER_DISPLAY': {
        const value: CounterDisplay = preferences.vcr.counterDisplay === 'TAPE' ? 'CLOCK' : 'TAPE';
        setPreferences((current) => ({ ...current, vcr: { ...current.vcr, counterDisplay: value } }));
        status('COUNTER DISPLAY', value);
        break;
      }
      case 'FEATURE_BLUE_BACK': {
        const value = !preferences.feature.blueBack;
        setPreferences((current) => ({ ...current, feature: { ...current.feature, blueBack: value } }));
        status('BLUE BACK', value ? copy.on : copy.off);
        break;
      }
      case 'FEATURE_OSD': {
        const value = !preferences.feature.osdDisplay;
        setPreferences((current) => ({ ...current, feature: { ...current.feature, osdDisplay: value } }));
        status('OSD DISPLAY', value ? copy.on : copy.off);
        break;
      }
      case 'FEATURE_AUTO_POWER': {
        const value = !preferences.feature.autoPowerOff;
        setPreferences((current) => ({ ...current, feature: { ...current.feature, autoPowerOff: value } }));
        status('AUTO POWER OFF', value ? copy.on : copy.off);
        break;
      }
      case 'FEATURE_CHILD_LOCK': {
        const value = !preferences.feature.childLock;
        setPreferences((current) => ({ ...current, feature: { ...current.feature, childLock: value } }));
        status('CHILD LOCK', value ? copy.on : copy.off);
        break;
      }
      case 'FEATURE_DEMO': {
        const value = !preferences.feature.demoMode;
        setPreferences((current) => ({ ...current, feature: { ...current.feature, demoMode: value } }));
        status('DEMO MODE', value ? copy.on : copy.off);
        break;
      }
      case 'CLOCK_DISPLAY': {
        const value = !preferences.clock.display;
        setPreferences((current) => ({ ...current, clock: { ...current.clock, display: value } }));
        status('CLOCK DISPLAY', value ? copy.on : copy.off);
        break;
      }
      case 'CLOCK_FORMAT': {
        const value: ClockFormat = preferences.clock.format === '24H' ? '12H' : '24H';
        setPreferences((current) => ({ ...current, clock: { ...current.clock, format: value } }));
        status('TIME FORMAT', value);
        break;
      }
      case 'CLOCK_SET_TIME':
        appendLog(['> SET TIME', 'USE COMMAND: TIME HH:MM']);
        focusCommand('TIME ');
        break;
      case 'CLOCK_SET_DATE':
        appendLog(['> SET DATE', 'USE COMMAND: DATE YYYY-MM-DD']);
        focusCommand('DATE ');
        break;
      case 'CHANNEL_SOURCE': {
        const value: ChannelSource = preferences.channel.source === 'ANTENNA' ? 'CABLE' : 'ANTENNA';
        setPreferences((current) => ({ ...current, channel: { ...current.channel, source: value } }));
        status('INPUT SOURCE', value);
        break;
      }
      case 'CHANNEL_SCAN': {
        const scanned = [true, true, false, true, true, false, true, false];
        setPreferences((current) => ({ ...current, channel: { ...current.channel, channels: scanned } }));
        appendLog([
          '> AUTO PROGRAM',
          'SIMULATED SCAN... OK',
          `CHANNEL MEMORY: ${scanned.filter(Boolean).length} STORED`,
        ]);
        triggerExecution('AUTO PROGRAM COMPLETE');
        break;
      }
      case 'LANG_ENGLISH':
        setPreferences((current) => ({ ...current, language: 'ENGLISH' }));
        appendLog(['LANGUAGE: ENGLISH... OK']);
        triggerExecution('LANGUAGE: ENGLISH');
        break;
      case 'LANG_CZECH':
        setPreferences((current) => ({ ...current, language: 'CZECH' }));
        appendLog(['JAZYK: ČEŠTINA... OK']);
        triggerExecution('JAZYK: ČEŠTINA');
        break;
      default: {
        if (row.key.startsWith('CHANNEL_')) {
          const channelIndex = Number(row.key.replace('CHANNEL_', ''));
          if (Number.isInteger(channelIndex) && channelIndex >= 0 && channelIndex < 8) {
            const value = !preferences.channel.channels[channelIndex];
            setPreferences((current) => ({
              ...current,
              channel: {
                ...current.channel,
                channels: current.channel.channels.map((enabled, index) => index === channelIndex ? value : enabled),
              },
            }));
            const name = `CHANNEL ${String(channelIndex + 1).padStart(2, '0')}`;
            status(name, value ? copy.on : copy.off);
          }
        }
      }
    }
  }, [appendLog, copy.off, copy.on, focusCommand, openScreen, preferences, rows, triggerExecution]);

  const executeCommand = useCallback((rawInput: string) => {
    const raw = rawInput.trim();
    if (!raw) return;

    const command = normalizeCommand(raw);
    const echo = `> ${raw}`;
    setHistory((previous) => [...previous, raw].slice(-80));
    setHistoryIndex(-1);
    draftRef.current = '';
    setInput('');

    if (['CLEAR', 'CLS', 'CISTIT', 'CLEAR SCREEN'].includes(command)) {
      setLogLines([]);
      returnToMenu(false);
      return;
    }

    if (['HELP', '?', 'POMOC'].includes(command)) {
      appendLog([
        echo,
        'HELP - COMMAND LIST:',
        'MENU / BACK / 1-5 / VCR / FEATURE / CLOCK / CHANNEL',
        'COLOR GREEN / ORANGE / WHITE',
        'TIME HH:MM / DATE YYYY-MM-DD / TIME FORMAT 12H|24H / CLOCK RESET',
        'LANG ENGLISH / LANG CZECH',
        'PLAY / STOP / PAUSE / REWIND / FF / EJECT / INSERT / STATUS',
        'CLEAR / EXIT',
      ]);
      return;
    }

    if (['MENU', 'HOME', 'BACK', 'ESC', '0'].includes(command)) {
      returnToMenu();
      return;
    }

    if (['COLOR GREEN', 'GREEN', 'ZELENY', 'ZELENA'].includes(command)) {
      setPreferences((current) => ({ ...current, phosphor: 'GREEN' }));
      appendLog([echo, 'COLOR: ZELENY... OK']);
      return;
    }
    if (['COLOR ORANGE', 'ORANGE', 'AMBER', 'ORANZOVY', 'ORANZOVA'].includes(command)) {
      setPreferences((current) => ({ ...current, phosphor: 'AMBER' }));
      appendLog([echo, 'COLOR: ORANZOVY... OK']);
      return;
    }
    if (['COLOR WHITE', 'WHITE', 'BILY', 'BILA'].includes(command)) {
      setPreferences((current) => ({ ...current, phosphor: 'WHITE' }));
      appendLog([echo, 'COLOR: BILY... OK']);
      return;
    }

    const directScreens: Record<string, Screen> = {
      VCR: 'vcr',
      'SET UP VCR': 'vcr',
      'SETUP VCR': 'vcr',
      FEATURE: 'feature',
      'SET UP FEATURE': 'feature',
      'SETUP FEATURE': 'feature',
      CLOCK: 'clock',
      'SET CLOCK': 'clock',
      CHANNEL: 'channel',
      'SET UP CHANNEL': 'channel',
      'SETUP CHANNEL': 'channel',
      LANGUAGE: 'language',
      IDIOMA: 'language',
    };
    if (directScreens[command]) {
      const next = directScreens[command];
      const label = COPY[preferences.language].headings[next];
      appendLog([echo]);
      openScreen(next, label);
      return;
    }

    if (command === 'LANG ENGLISH' || command === 'LANG CZECH') {
      const language: Language = command.endsWith('CZECH') ? 'CZECH' : 'ENGLISH';
      setPreferences((current) => ({ ...current, language }));
      appendLog([echo, `LANGUAGE: ${language}... OK`]);
      return;
    }

    if (/^[1-5]$/.test(command)) {
      const index = Number(command) - 1;
      if (screen === 'main') {
        const next = getMainScreen(index);
        appendLog([echo]);
        openScreen(next, COPY[preferences.language].main[index]);
      } else {
        appendLog([echo]);
        runMenuItem(index);
      }
      return;
    }

    if (['UP', 'DOWN'].includes(command)) {
      setMenuIndex((index) => command === 'DOWN'
        ? (index + 1) % rows.length
        : (index - 1 + rows.length) % rows.length);
      appendLog([echo]);
      return;
    }
    if (['SELECT', 'ENTER'].includes(command)) {
      appendLog([echo]);
      runMenuItem(menuIndex);
      return;
    }

    if (command === 'TIME FORMAT 12H' || command === 'TIME FORMAT 24H') {
      const format = command.endsWith('12H') ? '12H' : '24H';
      setPreferences((current) => ({ ...current, clock: { ...current.clock, format } }));
      appendLog([echo, `TIME FORMAT: ${format}... OK`]);
      return;
    }

    if (command === 'CLOCK RESET') {
      setPreferences((current) => ({ ...current, clock: { ...current.clock, offsetMs: 0 } }));
      appendLog([echo, 'CLOCK RESET TO SYSTEM TIME... OK']);
      return;
    }

    const timeMatch = /^TIME\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(command);
    if (timeMatch) {
      const hours = Number(timeMatch[1]);
      const minutes = Number(timeMatch[2]);
      const seconds = Number(timeMatch[3] ?? 0);
      if (hours > 23 || minutes > 59 || seconds > 59) {
        appendLog([echo, 'INVALID TIME — USE HH:MM']);
        return;
      }
      const current = new Date(Date.now() + preferences.clock.offsetMs);
      const target = new Date(
        current.getFullYear(), current.getMonth(), current.getDate(), hours, minutes, seconds, 0,
      );
      setPreferences((previous) => ({
        ...previous,
        clock: { ...previous.clock, offsetMs: target.getTime() - Date.now() },
      }));
      setClockTick(Date.now());
      appendLog([echo, `SYSTEM CLOCK: ${formatClock(target, preferences.clock.format)}... OK`]);
      return;
    }

    const dateMatch = /^DATE\s+(\d{4})-(\d{2})-(\d{2})$/.exec(command);
    if (dateMatch) {
      const year = Number(dateMatch[1]);
      const month = Number(dateMatch[2]);
      const day = Number(dateMatch[3]);
      const current = new Date(Date.now() + preferences.clock.offsetMs);
      const target = new Date(
        year, month - 1, day, current.getHours(), current.getMinutes(), current.getSeconds(), 0,
      );
      if (target.getFullYear() !== year || target.getMonth() !== month - 1 || target.getDate() !== day) {
        appendLog([echo, 'INVALID DATE — USE YYYY-MM-DD']);
        return;
      }
      setPreferences((previous) => ({
        ...previous,
        clock: { ...previous.clock, offsetMs: target.getTime() - Date.now() },
      }));
      setClockTick(Date.now());
      appendLog([echo, `SYSTEM DATE: ${formatDate(target)}... OK`]);
      return;
    }

    if (command === 'STATUS') {
      const clock = new Date(Date.now() + preferences.clock.offsetMs);
      appendLog([
        echo,
        `PHOSPHOR: ${preferences.phosphor}`,
        `LANGUAGE: ${preferences.language}`,
        `TAPE: ${tapeInserted ? 'INSERTED' : 'EJECTED'}`,
        `TRANSPORT: ${transport}`,
        `CLOCK: ${formatDate(clock)} ${formatClock(clock, preferences.clock.format)}`,
        `MENU: ${screen.toUpperCase()}`,
      ]);
      return;
    }

    if (command === 'PLAY') {
      if (!tapeInserted) {
        appendLog([echo, 'NO CASSETTE — USE INSERT']);
      } else {
        setTransport('PLAY');
        appendLog([echo, 'PLAY... OK']);
      }
      return;
    }
    if (command === 'STOP') {
      setTransport('STOP');
      appendLog([echo, 'STOP... OK']);
      return;
    }
    if (command === 'PAUSE') {
      if (transport === 'PLAY' || transport === 'REWIND' || transport === 'FAST FORWARD') {
        setTransport('PAUSE');
        appendLog([echo, 'PAUSE... OK']);
      } else {
        appendLog([echo, 'TRANSPORT IS NOT RUNNING']);
      }
      return;
    }
    if (command === 'REWIND' || command === 'REW') {
      if (!tapeInserted) appendLog([echo, 'NO CASSETTE — USE INSERT']);
      else {
        setTransport('REWIND');
        appendLog([echo, 'REWIND... OK']);
      }
      return;
    }
    if (command === 'FF' || command === 'FAST FORWARD') {
      if (!tapeInserted) appendLog([echo, 'NO CASSETTE — USE INSERT']);
      else {
        setTransport('FAST FORWARD');
        appendLog([echo, 'FAST FORWARD... OK']);
      }
      return;
    }
    if (command === 'EJECT') {
      setTapeInserted(false);
      setTransport('STOP');
      appendLog([echo, tapeInserted ? 'CASSETTE EJECTED... OK' : 'CASSETTE SLOT EMPTY']);
      return;
    }
    if (command === 'INSERT') {
      setTapeInserted(true);
      setTransport('STOP');
      appendLog([echo, tapeInserted ? 'CASSETTE ALREADY INSERTED' : 'CASSETTE INSERTED... OK']);
      return;
    }

    if (['EXIT', 'END', 'KONEC'].includes(command)) {
      returnToMenu();
      appendLog(['VCR MENU READY']);
      return;
    }

    appendLog([echo, `UNKNOWN COMMAND: ${raw} - napis HELP`]);
  }, [
    appendLog,
    menuIndex,
    openScreen,
    preferences,
    returnToMenu,
    rows.length,
    runMenuItem,
    screen,
    tapeInserted,
    transport,
  ]);

  const handleInputKeyDown = useCallback((event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (history.length === 0) return;
      if (historyIndex === -1) draftRef.current = input;
      const nextIndex = historyIndex === -1
        ? history.length - 1
        : Math.max(0, historyIndex - 1);
      setHistoryIndex(nextIndex);
      setInput(history[nextIndex]);
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (historyIndex === -1) return;
      const nextIndex = historyIndex + 1;
      if (nextIndex >= history.length) {
        setHistoryIndex(-1);
        setInput(draftRef.current);
      } else {
        setHistoryIndex(nextIndex);
        setInput(history[nextIndex]);
      }
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      inputRef.current?.blur();
      returnToMenu();
    }
  }, [history, historyIndex, input, returnToMenu]);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.tagName === 'INPUT') return;
      if (target?.tagName === 'BUTTON' && (event.key === 'Enter' || event.key === ' ')) return;

      if (event.key === 'Escape' || event.key === 'Home') {
        event.preventDefault();
        returnToMenu();
        return;
      }

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setMenuIndex((index) => (index + 1) % rows.length);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setMenuIndex((index) => (index - 1 + rows.length) % rows.length);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        runMenuItem(menuIndex);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuIndex, returnToMenu, rows.length, runMenuItem]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    executeCommand(input);
  };

  const shellStyle = {
    '--phosphor': ph.primary,
    '--phosphor-dim': ph.dim,
    '--phosphor-bright': ph.bright,
    '--phosphor-glow': ph.glow,
  } as ShellStyle;

  const heading = copy.headings[screen];

  return (
    <div className="vhs-shell" style={shellStyle}>
      <div className="screen-effects scanlines" aria-hidden="true" />
      <div className="screen-effects vignette" aria-hidden="true" />
      {glitchOn && (
        <div
          className="glitch-flash"
          aria-hidden="true"
          style={{ top: `${glitchTop}%`, background: ph.primary, boxShadow: ph.glow }}
        />
      )}

      <header className="phosphor-toolbar" aria-label="Výběr barvy displeje">
        {PHOSPHOR_KEYS.map((key) => {
          const color = PHOSPHORS[key];
          const active = phosphor === key;
          return (
            <button
              key={key}
              type="button"
              className={`phosphor-button${active ? ' is-active' : ''}`}
              onClick={() => selectPhosphor(key)}
              aria-pressed={active}
              style={{
                '--button-color': color.primary,
                '--button-glow': color.glow,
              } as PhosphorButtonStyle}
            >
              [{color.label}]
            </button>
          );
        })}
      </header>

      {storageError && (
        <p className="storage-warning" role="status">
          LOCAL SAVE UNAVAILABLE — SESSION ONLY
        </p>
      )}

      <main className="terminal-main" onClick={() => inputRef.current?.focus()}>
        <div className="terminal-frame">
          <h1 className="terminal-title">&gt; VHS://MENU.EXE</h1>

          <section className="terminal-menu" aria-label={heading}>
            <h2 className="menu-heading">---------- {heading} ----------</h2>
            <div className="menu-options" role="menu" aria-label={heading}>
              {rows.map((row, index) => {
                const active = index === menuIndex;
                return (
                  <button
                    key={row.key}
                    type="button"
                    role="menuitem"
                    aria-current={active ? 'true' : undefined}
                    className={`menu-option${active ? ' is-active' : ''}`}
                    onMouseEnter={() => setMenuIndex(index)}
                    onFocus={() => setMenuIndex(index)}
                    onClick={(event) => {
                      event.stopPropagation();
                      runMenuItem(index);
                      inputRef.current?.blur();
                    }}
                  >
                    <span className="menu-indicator" aria-hidden="true">{active ? '>' : ' '}</span>
                    <span>{row.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="menu-help">{copy.select}</p>
          </section>

          <div
            ref={logRef}
            className="terminal-log"
            role="log"
            aria-live="polite"
            aria-label="Terminal log"
          >
            {logLines.length === 0 ? (
              <p className="log-line is-empty">_</p>
            ) : (
              logLines.map((line, index) => (
                <p className="log-line" key={`${index}-${line}`}>{line}</p>
              ))
            )}
          </div>

          <p className="execution-status" aria-live="polite">{executionText || '\u00A0'}</p>

          <form className="command-form" onSubmit={handleSubmit} onClick={(event) => event.stopPropagation()}>
            <label htmlFor="vhs-command" className="command-label">C:\VHS&gt;&nbsp;</label>
            <input
              id="vhs-command"
              ref={inputRef}
              className="command-input"
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                setHistoryIndex(-1);
              }}
              onKeyDown={handleInputKeyDown}
              aria-label="Příkazový řádek"
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="go"
              style={{ width: `${Math.max(input.length, 1)}ch` }}
            />
            <span className="command-cursor" aria-hidden="true">▯</span>
          </form>
          <p className="command-hint">{copy.history}</p>
        </div>
      </main>
    </div>
  );
}
