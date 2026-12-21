export type GuideStep = {
  title: string;
  detail: string;
  screen: string;
  rows: string[];
  highlight: number;
  hold?: "globe" | "space";
  gear?: boolean;
};

export const IPHONE_GUIDE: GuideStep[] = [
  {
    title: "Open Settings",
    detail: "On your iPhone, tap General.",
    screen: "Settings",
    rows: ["Notifications", "General", "Accessibility"],
    highlight: 1,
  },
  {
    title: "Find Keyboard",
    detail: "Open Keyboard in General.",
    screen: "General",
    rows: ["Date & Time", "Keyboard", "Language & Region"],
    highlight: 1,
  },
  {
    title: "Open your keyboard list",
    detail: "Tap Keyboards at the top.",
    screen: "Keyboard",
    rows: ["Keyboards", "Text Replacement", "One-Handed Keyboard"],
    highlight: 0,
  },
  {
    title: "Add a language",
    detail: "Keep English on your list.",
    screen: "Keyboards",
    rows: ["English (US)", "Emoji", "Add New Keyboard…"],
    highlight: 2,
  },
  {
    title: "Find Vietnamese",
    detail: "Scroll to Vietnamese or search for it.",
    screen: "Add New Keyboard",
    rows: ["Ukrainian", "Vietnamese", "Welsh"],
    highlight: 1,
  },
  {
    title: "Choose Telex",
    detail: "Select Telex, then tap Done if shown.",
    screen: "Vietnamese",
    rows: ["Telex", "VNI", "VIQR"],
    highlight: 0,
  },
  {
    title: "Switch to Vietnamese",
    detail: "Return to the app. Hold the globe or emoji key.",
    screen: "Keyboard menu",
    rows: ["English (US)", "Vietnamese • Telex", "Emoji"],
    highlight: 1,
    hold: "globe",
  },
];

export const ANDROID_GUIDE: GuideStep[] = [
  {
    title: "Open Gboard",
    detail: "Tap a text field to bring up your keyboard.",
    screen: "Gboard",
    rows: ["Tap the settings gear"],
    highlight: 0,
    gear: true,
  },
  {
    title: "Open Languages",
    detail: "On Gboard’s settings screen, tap Languages.",
    screen: "Gboard settings",
    rows: ["Languages", "Preferences", "Theme"],
    highlight: 0,
  },
  {
    title: "Add a keyboard",
    detail: "Keep English and add a second language.",
    screen: "Languages",
    rows: ["English (US)", "Add keyboard"],
    highlight: 1,
  },
  {
    title: "Find Vietnamese",
    detail: "Search for Vietnamese or Tiếng Việt.",
    screen: "Add keyboard",
    rows: ["Urdu", "Vietnamese", "Welsh"],
    highlight: 1,
  },
  {
    title: "Choose Telex",
    detail: "Select the Telex layout, then tap Done.",
    screen: "Vietnamese",
    rows: ["Telex", "VNI"],
    highlight: 0,
  },
  {
    title: "Switch to Vietnamese",
    detail: "Return to the app. Hold the space bar.",
    screen: "Choose keyboard",
    rows: ["English (US)", "Vietnamese • Telex"],
    highlight: 1,
    hold: "space",
  },
];

export const GBOARD_HELP_URL = "https://support.google.com/gboard/answer/2842292?hl=en";
export const KEYBOARD_VIDEO_SRC = "/guides/ami-keyboard.mp4";
