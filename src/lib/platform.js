// Which keyboard the viewer has, for shortcut hints and handlers.

/** True on macOS and iPadOS/iOS (⌘ instead of Ctrl). */
export function detectMac(nav = typeof navigator === 'undefined' ? undefined : navigator) {
  if (!nav) return false;
  // userAgentData is the current API; navigator.platform is deprecated but
  // still the only one Safari and Firefox offer
  const platform = nav.userAgentData?.platform || nav.platform || '';
  return /mac|iphone|ipad|ipod/i.test(platform);
}

export const isMac = detectMac();

/**
 * Whether a keydown is the "Mod+key" shortcut: ⌘+key on a Mac (Ctrl+key
 * there is a text-editing key, e.g. Ctrl+K deletes to the end of the line),
 * Ctrl+key elsewhere (the Windows key is the system's).
 */
export function isModShortcut(event, key, mac = isMac) {
  if (event.key?.toLowerCase() !== key || event.altKey || event.shiftKey) return false;
  return mac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
}

/** The labels of the modifier and Enter keys on the viewer's keyboard. */
export const keyLabels = (mac = isMac) => ({
  mod: mac ? '⌘' : 'Ctrl',
  enter: mac ? '↩ Return' : 'Enter',
});
