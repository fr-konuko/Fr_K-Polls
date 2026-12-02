export type CookieChoice = "accepted" | "rejected" | null;

const storageKey = "jr-cookie-preferences-v1";
const themeKey = "frk-polls-theme";
const changeEvent = "jr-cookie-preferences-change";
let fallbackChoice: CookieChoice | undefined;

export function getCookieChoice(): CookieChoice {
  if (fallbackChoice !== undefined) return fallbackChoice;
  try {
    const value = window.localStorage.getItem(storageKey);
    return value === "accepted" || value === "rejected" ? value : null;
  } catch {
    return null;
  }
}

export function subscribeCookieChoice(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(changeEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(changeEvent, onChange);
  };
}

export function rememberTheme(theme: string) {
  try {
    if (getCookieChoice() === "accepted") window.localStorage.setItem(themeKey, theme);
    else window.localStorage.removeItem(themeKey);
  } catch { /* Theme changes still work for this visit. */ }
}

export function getSavedTheme() {
  try {
    if (getCookieChoice() !== "accepted") {
      window.localStorage.removeItem(themeKey);
      return null;
    }
    return window.localStorage.getItem(themeKey);
  } catch {
    return null;
  }
}

export function saveCookieChoice(allowPreferences: boolean) {
  const choice = allowPreferences ? "accepted" : "rejected";
  try {
    // Remembering the consent choice itself is required to honour it on later visits.
    window.localStorage.setItem(storageKey, choice);
    fallbackChoice = undefined;
  } catch {
    fallbackChoice = choice;
  }
  rememberTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  window.dispatchEvent(new Event(changeEvent));
}
