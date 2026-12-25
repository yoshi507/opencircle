"use client";

import { useEffect, useState } from "react";
import {
  Download,
  Monitor,
  Apple,
  Smartphone,
  Loader2,
  ExternalLink,
  Terminal,
} from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

// Real installer assets from the latest GitHub Release. Asset names are
// produced by .github/workflows/build-native.yml — keep them in sync.
const RELEASE_BASE =
  "https://github.com/yoshi507/opencircle/releases/latest/download";
const RELEASES_PAGE = "https://github.com/yoshi507/opencircle/releases";

const platforms = [
  {
    id: "windows",
    name: "Windows",
    icon: Monitor,
    blurb: "Installer (.exe) for Windows 10/11.",
    downloads: [
      { label: "Download for x64", href: `${RELEASE_BASE}/OpenCircle-Windows-x64-setup.exe` },
      { label: "Download for ARM64", href: `${RELEASE_BASE}/OpenCircle-Windows-arm64-setup.exe` },
      { label: "Portable x64", href: `${RELEASE_BASE}/OpenCircle-Windows-x64-portable.exe` },
    ],
    note: "Unsigned: SmartScreen may warn about an unknown publisher — click “More info” → “Run anyway”.",
  },
  {
    id: "mac",
    name: "macOS",
    icon: Apple,
    blurb: "Disk image (.dmg). Apple Silicon = M1/M2/M3/M4, Intel = older Macs.",
    downloads: [
      { label: "Download for Apple Silicon", href: `${RELEASE_BASE}/OpenCircle-macOS-arm64.dmg` },
      { label: "Download for Intel", href: `${RELEASE_BASE}/OpenCircle-macOS-x64.dmg` },
    ],
    note: "Unsigned: after dragging to Applications, right-click OpenCircle → Open the first time (Gatekeeper).",
  },
  {
    id: "linux",
    name: "Linux",
    icon: Terminal,
    blurb: "AppImage for x64 and arm64 Linux (arm64 = 64-bit Raspberry Pi OS) — no install needed.",
    downloads: [
      { label: "Download AppImage (x64)", href: `${RELEASE_BASE}/OpenCircle-Linux-x86_64.AppImage` },
      { label: "Download AppImage (arm64 / Raspberry Pi)", href: `${RELEASE_BASE}/OpenCircle-Linux-arm64.AppImage` },
      { label: "Download .deb (arm64)", href: `${RELEASE_BASE}/OpenCircle-Linux-arm64.deb` },
    ],
    note: "Run: chmod +x OpenCircle-Linux-*.AppImage, then launch it.",
  },
  {
    id: "android",
    name: "Android",
    icon: Smartphone,
    blurb: "APK — install via Files or ADB.",
    downloads: [
      { label: "Download APK", href: `${RELEASE_BASE}/OpenCircle-Android.apk` },
    ],
    note: "Debug-signed: allow installs from your browser/files app when Android asks.",
  },
  {
    id: "ios",
    name: "iOS",
    icon: Apple,
    blurb: "Unsigned IPA for sideloading (AltStore / Sideloadly / Xcode).",
    downloads: [
      { label: "Download unsigned IPA", href: `${RELEASE_BASE}/OpenCircle-iOS-unsigned.ipa` },
    ],
    note: "Cannot install as-is: Apple requires signing with your own Apple ID. The web app (Add to Home Screen) works without sideloading.",
  },
];

export function DownloadClient() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    null
  );
  const [installing, setInstalling] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    if (window.matchMedia("(display-mode: standalone)").matches) {
      setInstalled(true);
    }
    function onBip(e: Event) {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    }
    window.addEventListener("beforeinstallprompt", onBip);
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);

  async function handlePwaInstall() {
    if (!deferred) return;
    setInstalling(true);
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    if (outcome === "accepted") setInstalled(true);
    setDeferred(null);
    setInstalling(false);
  }

  return (
    <div className="space-y-8">
      <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
        <h2 className="font-semibold text-lg">Native installers</h2>
        <p className="text-sm text-muted-foreground">
          Direct downloads from the latest GitHub Release — Windows, macOS
          (Apple Silicon + Intel), Linux, Android and iOS. Builds are
          unsigned (no paid Apple/Microsoft certificates yet), so your OS
          will show a first-run warning; each card explains the click-through.
        </p>
        <a
          href={RELEASES_PAGE}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border text-sm font-semibold hover:bg-accent"
        >
          <ExternalLink className="w-4 h-4" />
          All releases + checksums
        </a>
      </div>

      {(deferred || installed) && (
        <div className="rounded-2xl border border-primary/30 bg-primary/10 p-5 flex flex-col sm:flex-row items-center gap-4 justify-between">
          <div>
            <p className="font-semibold">
              {installed ? "Web app installed" : "Quick install (PWA)"}
            </p>
            <p className="text-sm text-muted-foreground">
              Instant full-screen install, no download needed.
            </p>
          </div>
          {!installed && deferred && (
            <button
              onClick={handlePwaInstall}
              disabled={installing}
              className="shrink-0 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold flex items-center gap-2"
            >
              {installing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              Install now
            </button>
          )}
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        {platforms.map((p) => {
          const Icon = p.icon;
          return (
            <div
              key={p.id}
              className="rounded-2xl border border-border bg-card p-5 flex flex-col gap-3"
            >
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-lg">{p.name}</h2>
                  <p className="text-sm text-muted-foreground">{p.blurb}</p>
                </div>
              </div>
              <div className="flex flex-col gap-2 mt-auto">
                {p.downloads.map((d, i) => (
                  <a
                    key={d.href}
                    href={d.href}
                    className={
                      i === 0
                        ? "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
                        : "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-secondary hover:bg-accent text-sm font-semibold"
                    }
                  >
                    <Download className="w-4 h-4" />
                    {d.label}
                  </a>
                ))}
              </div>
              <p className="text-xs text-amber-400/90">{p.note}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
