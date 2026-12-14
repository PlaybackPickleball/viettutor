export {
  lookupLocal,
  localLexiconSize,
  resetQuickTranslateLexiconForTests,
} from "./localDictionary";
export { guessDirection, normalizeQtText, oppositeDirection, qtLookupKey } from "./normalize";
export type {
  AudioStatus,
  QuickTranslateAudio,
  QuickTranslateHit,
  QuickTranslateMiss,
  QuickTranslateResponse,
  TranslateContext,
  TranslateDirection,
} from "./types";
export { QT_CONTEXT_LABELS, QT_MAX_CHARS } from "./types";
