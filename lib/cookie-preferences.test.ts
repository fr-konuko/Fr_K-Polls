import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("cookie preferences", () => {
  let values: Map<string, string>;
  let storage: { getItem: ReturnType<typeof vi.fn>; setItem: ReturnType<typeof vi.fn>; removeItem: ReturnType<typeof vi.fn> };
  let browser: EventTarget;
  let preferences: typeof import("./cookie-preferences");

  beforeEach(async () => {
    vi.resetModules();
    values = new Map();
    storage = {
      getItem: vi.fn((key: string) => values.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => { values.set(key, value); }),
      removeItem: vi.fn((key: string) => { values.delete(key); }),
    };
    browser = Object.assign(new EventTarget(), { localStorage: storage });
    vi.stubGlobal("window", browser);
    vi.stubGlobal("document", { documentElement: { dataset: { theme: "dark" } } });
    preferences = await import("./cookie-preferences");
  });

  afterEach(() => vi.unstubAllGlobals());

  it("does not remember a theme before the visitor chooses, including old notice acknowledgements", () => {
    values.set("jr-cookie-notice-v1", "acknowledged");
    values.set("frk-polls-theme", "dark");
    expect(preferences.getCookieChoice()).toBeNull();
    expect(preferences.getSavedTheme()).toBeNull();
    preferences.rememberTheme("dark");
    expect(values.has("frk-polls-theme")).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("accepts preferences and restores the saved choice and theme on a later visit", async () => {
    preferences.saveCookieChoice(true);
    expect(preferences.getCookieChoice()).toBe("accepted");
    expect(preferences.getSavedTheme()).toBe("dark");
    preferences.rememberTheme("light");
    vi.resetModules();
    const nextVisit = await import("./cookie-preferences");
    expect(nextVisit.getCookieChoice()).toBe("accepted");
    expect(nextVisit.getSavedTheme()).toBe("light");
  });

  it("revokes previously accepted preferences and prevents further theme persistence", () => {
    preferences.saveCookieChoice(true);
    preferences.saveCookieChoice(false);
    expect(preferences.getCookieChoice()).toBe("rejected");
    expect(values.has("frk-polls-theme")).toBe(false);
    preferences.rememberTheme("light");
    expect(preferences.getSavedTheme()).toBeNull();
    expect(values.has("frk-polls-theme")).toBe(false);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("treats an invalid stored choice as undecided", () => {
    values.set("jr-cookie-preferences-v1", "invalid");
    expect(preferences.getCookieChoice()).toBeNull();
  });

  it.each(["blocked", "full"])("honours changes for this visit when storage is %s", (mode) => {
    if (mode === "blocked") storage.getItem.mockImplementation(() => { throw new Error("Blocked"); });
    storage.setItem.mockImplementation(() => { throw new Error("Cannot write"); });
    preferences.saveCookieChoice(true);
    expect(preferences.getCookieChoice()).toBe("accepted");
    preferences.saveCookieChoice(false);
    expect(preferences.getCookieChoice()).toBe("rejected");
    expect(preferences.getSavedTheme()).toBeNull();
  });

  it("updates subscribers for this tab and changes from other tabs, with cleanup", () => {
    const choices: (string | null)[] = [];
    const unsubscribe = preferences.subscribeCookieChoice(() => choices.push(preferences.getCookieChoice()));
    preferences.saveCookieChoice(true);
    values.set("jr-cookie-preferences-v1", "rejected");
    browser.dispatchEvent(new Event("storage"));
    expect(choices).toEqual(["accepted", "rejected"]);
    unsubscribe();
    preferences.saveCookieChoice(true);
    expect(choices).toHaveLength(2);
  });
});
