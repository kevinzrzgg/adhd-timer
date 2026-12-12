// The words the site's own code writes. Page copy lives in content/*.json; a
// tool's labels, buttons, states, errors, aria-labels and the chrome's own
// words come from here, by key. The page passes uiStringsFor(language) to its
// client tools as a prop (this module imports nothing).

/** Every string the site's code uses, in the primary language. */
const primary = {
  toolTitle: "Visual countdown",
  minutes: "Minutes",
  seconds: "Seconds",
  interval: "Interval chime",
  intervalOff: "Off",
  interval1: "1 minute",
  interval5: "5 minutes",
  interval10: "10 minutes",
  start: "Start",
  enterMinutes: "Enter minutes",
  enterSeconds: "Enter seconds",
  zeroLength: "Enter a length above zero.",
  pause: "Pause",
  resume: "Resume",
  reset: "Reset",
  done: "Time is up",
  remaining: "Time left",
  skipToContent: "Skip to content",
  menu: "Menu",
  close: "Close",
  footerNav: "Site pages",
  footerProduct: "Product",
  // leftover labels still imported by older pages
  modeFocus: "Focus",
  modeShort: "Short break",
  modeLong: "Long break",
  presets: "Presets",
  minutesLabel: "Minutes",
  minutesHint: "Between 1 and 180",
  startBreak: "Start a {n} minute break",
  startFocus: "Start focusing",
  settings: "Settings",
  settingsOpen: "Hide settings",
  timerLabel: "Visual focus timer",
  remainingLabel: "Time remaining",
  minutesLeft: "minutes left",
  secondsLeft: "seconds left",
  onBreak: "on a break",
  pausedWord: "paused",
  roundDone: "Round {n} finished",
  minutesDone: "{n} minutes of focus are in your history.",
  breakDone: "Break over. Start the next round when you are ready.",
  errorRange: "Enter a whole number between 1 and 180.",
  alarmNote: "The alarm sounds and the page flashes when it reaches zero.",
  runningNote: "Space starts and pauses. The tab title counts down too.",
  // settings
  sound: "Sound",
  ring: "End-of-round bell",
  ringHint: "Test",
  volume: "Volume",
  tick: "Tick each second",
  chime: "Chime during a round",
  chimeOff: "Off",
  chime1: "Every 1 minute",
  chime5: "Every 5 minutes",
  autoStart: "Start the next round by itself",
  notify: "Send a system notification at zero",
  notifyAsk: "Ask for permission",
  notifyGranted: "On",
  notifyDenied: "Blocked by the browser",
  lengthFocus: "Focus length",
  lengthShort: "Short break",
  lengthLong: "Long break",
  roundsBeforeLong: "Focus rounds before a long break",
  install: "Install the app",
  installHint: "Add Adhd Timer to your home screen or desktop and it opens full screen, with no other tabs in reach.",
  // history
  history: "Your focus",
  todayCount: "{n} focus rounds today",
  todayNone: "No focus round finished yet today",
  streak: "{n} day streak",
  streakOne: "1 day streak",
  last7: "Minutes focused, last 7 days",
  todayRounds: "Today's rounds",
  emptyHistory: "Finished rounds appear here, stored only in this browser.",
  deleteRound: "Delete this round",
  roundOf: "{n} min round",
  completedAt: "finished {time}",
  deleteUndo: "Round deleted.",
  // contact form
  contactName: "Your name",
  contactEmail: "Email for the reply",
  contactMessage: "Message",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactSaved: "Your message is stored. The owner reads it and replies to your email.",
  contactError: "The message did not send. Check the fields and try again.",
  contactMissing: "Fill in the email and the message.",
  formRequired: "required",
  // chrome
  onThisPage: "On this page",
  backToTop: "Back to top",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

const translations: Record<string, Partial<UiStrings>> = {};

export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}

/** The chrome's words (header, footer, skip link, the page's own frame), by language. */
const chromeEn = {
  skip: "Skip to the timer",
  menu: "Menu",
  close: "Close menu",
  replies: "Replies",
  contactLink: "Contact the owner",
  questions: "Questions",
  backTitle: "Start a timer",
};
export type ChromeKey = keyof typeof chromeEn;
const chromeOther: Record<string, Partial<Record<ChromeKey, string>>> = {};
export function chromeStrings(language?: string): Record<ChromeKey, string> {
  const code = (language || "").trim().toLowerCase();
  return { ...chromeEn, ...(chromeOther[code] ?? chromeOther[code.split("-")[0]] ?? {}) };
}
