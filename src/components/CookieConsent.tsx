
"use client";

import { useEffect, useState } from "react";

type CookiePreferences = {
  essential: true;
  analytics: boolean;
  marketing: boolean;
};

const STORAGE_KEY = "backrise-cookie-consent";

export default function CookieConsent() {
  const [preferences, setPreferences] =
    useState<CookiePreferences | null>(null);

  const [showBanner, setShowBanner] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);

      if (saved) {
        const parsed = JSON.parse(saved) as CookiePreferences;
        setPreferences(parsed);
        setAnalytics(parsed.analytics);
        setMarketing(parsed.marketing);
      } else {
        setShowBanner(true);
      }
    } catch {
      setShowBanner(true);
    }
  }, []);

  function savePreferences(next: CookiePreferences) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setPreferences(next);
    setAnalytics(next.analytics);
    setMarketing(next.marketing);
    setShowBanner(false);
    setShowSettings(false);
  }

  function acceptAll() {
    savePreferences({
      essential: true,
      analytics: true,
      marketing: true,
    });
  }

  function rejectOptional() {
    savePreferences({
      essential: true,
      analytics: false,
      marketing: false,
    });
  }

  function saveCustom() {
    savePreferences({
      essential: true,
      analytics,
      marketing,
    });
  }

  return (
    <>
      {!showBanner && preferences && (
        <button
          type="button"
          onClick={() => {
            setShowBanner(true);
            setShowSettings(true);
          }}
          className="cookie-settings-trigger"
        >
          Cookie settings
        </button>
      )}

      {showBanner && (
        <div className="cookie-banner" role="dialog" aria-label="Cookie preferences">
          <div className="cookie-banner-content">
            <div className="cookie-banner-copy">
              <h2>Your privacy matters</h2>
              <p>
                Backrise uses essential cookies to keep the platform secure
                and help you sign in. With your permission, we may also use
                optional cookies to understand site usage and improve your
                experience.
                {" "}
                <a href="/privacy">Read our Privacy Policy</a>.
              </p>
            </div>

            {showSettings ? (
              <div className="cookie-preferences">
                <div className="cookie-preference-row">
                  <div>
                    <strong>Essential cookies</strong>
                    <p>Required for security, authentication and core features.</p>
                  </div>
                  <span className="cookie-always-on">Always on</span>
                </div>

                <label className="cookie-preference-row">
                  <div>
                    <strong>Analytics cookies</strong>
                    <p>Help us understand how people use Backrise.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={analytics}
                    onChange={(event) => setAnalytics(event.target.checked)}
                  />
                </label>

                <label className="cookie-preference-row">
                  <div>
                    <strong>Marketing cookies</strong>
                    <p>May be used to measure and improve promotional campaigns.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={marketing}
                    onChange={(event) => setMarketing(event.target.checked)}
                  />
                </label>

                <div className="cookie-actions">
                  <button type="button" onClick={rejectOptional} className="cookie-button cookie-secondary">
                    Reject optional
                  </button>
                  <button type="button" onClick={saveCustom} className="cookie-button cookie-primary">
                    Save my choices
                  </button>
                </div>
              </div>
            ) : (
              <div className="cookie-actions">
                <button type="button" onClick={rejectOptional} className="cookie-button cookie-secondary">
                  Reject optional
                </button>
                <button
                  type="button"
                  onClick={() => setShowSettings(true)}
                  className="cookie-button cookie-secondary"
                >
                  Cookie settings
                </button>
                <button type="button" onClick={acceptAll} className="cookie-button cookie-primary">
                  Accept all
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
