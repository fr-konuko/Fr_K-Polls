"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { getCookieChoice, saveCookieChoice, subscribeCookieChoice } from "@/lib/cookie-preferences";

function serverSnapshot() {
  return "server" as const;
}

export function CookieNotice() {
  const choice = useSyncExternalStore(subscribeCookieChoice, getCookieChoice, serverSnapshot);
  const dialog = useRef<HTMLDialogElement>(null);
  const [allowPreferences, setAllowPreferences] = useState(false);

  function openSettings() {
    setAllowPreferences(getCookieChoice() === "accepted");
    dialog.current?.showModal();
  }

  return (
    <>
      <button className="cookie-notice-toggle" type="button" onClick={openSettings} aria-haspopup="dialog" aria-controls="cookie-settings">
        Cookie settings
      </button>
      {choice === null && (
        <section id="cookie-notice" className="cookie-notice" aria-labelledby="cookie-notice-title">
          <div>
            <h2 id="cookie-notice-title">Cookies on JR Africa</h2>
            <p>We use essential cookies to keep you securely signed in. With your permission, we also remember your colour theme. We do not use advertising or analytics cookies.</p>
            <Link href="/cookies">How we use cookies</Link>
          </div>
          <div className="cookie-notice-actions">
            <button className="button button-primary" type="button" onClick={() => saveCookieChoice(true)}>Accept all</button>
            <button className="button button-secondary" type="button" onClick={() => saveCookieChoice(false)}>Reject all</button>
            <button className="button button-secondary" type="button" onClick={openSettings} aria-haspopup="dialog" aria-controls="cookie-settings">Cookie settings</button>
          </div>
        </section>
      )}
      <dialog ref={dialog} id="cookie-settings" className="poll-share-dialog cookie-settings-dialog" aria-labelledby="cookie-settings-title" aria-describedby="cookie-settings-description">
        <form onSubmit={(event) => { event.preventDefault(); saveCookieChoice(allowPreferences); dialog.current?.close(); }}>
          <h2 id="cookie-settings-title">Cookie settings</h2>
          <p id="cookie-settings-description">Choose what this browser remembers. Essential cookies stay on so sign-in and security features work.</p>
          <label className="cookie-category">
            <input type="checkbox" checked disabled aria-describedby="cookie-essential-description" />
            <span><strong>Essential — always on</strong><span id="cookie-essential-description">Sign-in cookies and a record of your cookie choice. Accept all and Reject all both keep these enabled.</span></span>
          </label>
          <label className="cookie-category">
            <input type="checkbox" checked={allowPreferences} onChange={(event) => setAllowPreferences(event.target.checked)} aria-describedby="cookie-preferences-description" />
            <span><strong>Preferences</strong><span id="cookie-preferences-description">Remember your colour theme between visits. If switched off, theme changes work for the current visit only.</span></span>
          </label>
          <p>Advertising and analytics cookies are not used. <Link href="/cookies">Read our cookie information</Link>.</p>
          <div className="dialog-actions">
            <button className="button button-secondary" type="button" onClick={() => dialog.current?.close()}>Cancel</button>
            <button className="button button-primary" type="submit">Save settings</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
