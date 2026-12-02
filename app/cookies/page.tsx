import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/PageIntro";

export const metadata: Metadata = {
  title: "Cookies & browser storage",
  description: "Learn how JR Africa uses sign-in cookies and remembers your browser preferences.",
};

export default function CookiesPage() {
  return (
    <main id="main-content" className="shell page narrow cookie-policy">
      <PageIntro section="Your browser & privacy" title="Cookies & browser storage" description="What we store in your browser, why we use it, and how you can manage it." />
      <section aria-labelledby="cookies-purpose">
        <h2 id="cookies-purpose">What are cookies?</h2>
        <p>Cookies are small pieces of information stored by your browser and sent back to the website. They let us recognise your signed-in session as you move between pages. Local storage is a separate browser feature we use to remember preferences on your device.</p>
      </section>
      <section aria-labelledby="cookies-used">
        <h2 id="cookies-used">What this website uses</h2>
        <dl>
          <dt>Sign-in cookies</dt>
          <dd>When you sign in, a cookie keeps your voter or administrator session active for up to five days, or until you sign out. These cookies are required for signed-in features. You can browse public polls, results, and reports without signing in.</dd>
          <dt>Colour theme</dt>
          <dd>If you accept preference storage, local storage remembers your choice of light or dark theme between visits until you clear the website&apos;s stored data. If you reject it, we remove the saved theme; you can still change the theme for the current visit.</dd>
          <dt>Cookie choice</dt>
          <dd>Local storage remembers your cookie choice so we can honour it on later visits. You can change it at any time using &ldquo;Cookie settings&rdquo; in the footer. If browser storage is blocked, your choice applies for the current visit.</dd>
        </dl>
      </section>
      <section aria-labelledby="cookies-tracking">
        <h2 id="cookies-tracking">Advertising, analytics & security services</h2>
        <p>This website does not currently use advertising or analytics cookies. Accept all enables optional preference storage. Reject all disables it. Both choices keep essential sign-in cookies and storage of your cookie choice enabled.</p>
        <p>If you choose Google sign-in, Firebase Authentication connects to Google to authenticate your account. Google may use its own cookies during that process under its <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">privacy policy</a>.</p>
        <p>When you review a vote, Cloudflare Turnstile runs a required security check to help distinguish human visitors from automated submissions. This connects your browser to Cloudflare and processes browser and connection information under <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer">Cloudflare&apos;s privacy policy</a>. Rejecting optional preferences does not disable this security check.</p>
      </section>
      <section aria-labelledby="cookies-control">
        <h2 id="cookies-control">Your controls</h2>
        <p>Select &ldquo;Cookie settings&rdquo; in the footer to change preference storage and save your settings. Closing the settings without saving leaves your previous choice unchanged.</p>
        <p>You can delete or block cookies and local storage through your browser&apos;s site settings. Blocking sign-in cookies prevents you from staying signed in and using voting or administration features. Clearing browser data does not remove a recorded vote or let the same account vote again for the same position in a poll.</p>
        <p>Have a question about how the website works? <Link href="/contact">Contact us</Link>.</p>
      </section>
    </main>
  );
}
