import { useEffect, useRef } from "react";

// Cloudflare Turnstile widget. Renders nothing unless VITE_TURNSTILE_SITE_KEY is
// set, so local dev and any deploy without a key keep working. Supabase enforces
// the check server-side once CAPTCHA is enabled in Auth → Attack Protection; a
// token is single-use, so the parent remounts this (via `key`) after each attempt.
export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || "";

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptPromise = null;

function loadScript() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = SCRIPT_SRC;
      s.async = true;
      s.onload = () => resolve(window.turnstile);
      s.onerror = () => { scriptPromise = null; reject(new Error("Turnstile failed to load")); };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

export default function Turnstile({ onToken }) {
  const ref = useRef(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    let widgetId = null;
    let cancelled = false;

    loadScript()
      .then((ts) => {
        if (cancelled || !ref.current) return;
        widgetId = ts.render(ref.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: "auto",
          callback:           (token) => onTokenRef.current(token),
          "expired-callback": ()      => onTokenRef.current(null),
          "error-callback":   ()      => onTokenRef.current(null, "Couldn't verify you're human. Check your connection and try again."),
        });
      })
      .catch(() => onTokenRef.current(null, "Couldn't load the human-check. Disable ad/tracker blockers for this site and reload."));

    return () => {
      cancelled = true;
      if (widgetId !== null) window.turnstile?.remove(widgetId);
    };
  }, []);

  if (!TURNSTILE_SITE_KEY) return null;
  return <div ref={ref} style={{ display: "flex", justifyContent: "center", margin: "0 0 12px", minHeight: "65px" }} />;
}
