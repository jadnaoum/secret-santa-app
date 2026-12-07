"use client";

// Gets each family member set up before the draw:
//   1. Secret Santa on their home screen
//   2. Notifications turned on (with a push token saved, so we can reach them)
//
// Two parts:
//   • A pop-up that opens every time they visit until they're set up: first
//     "add to home screen" (one tap on Android/Chrome, a visual tutorial on iPhone),
//     then "allow notifications" (one tap → the phone's own Allow prompt).
//     "Not now" hides it until the next visit.
//   • A small checklist on the page showing where they are.
// Everything reads the phone's real state, so nobody can skip it by accident.

import Image from "next/image";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  Bell,
  BellRing,
  Check,
  Ellipsis,
  EllipsisVertical,
  Menu,
  RefreshCw,
  Share,
  SquarePlus,
} from "lucide-react";
import {
  logSetupEvent,
  markMemberInstalled,
  markMemberUninstalled,
  saveMemberFcmToken,
} from "@/app/actions";
import { getFcmToken } from "@/lib/firebase/client";
import { ConfettiBurst } from "@/components/festive";

type Platform = "ios" | "android" | "other";
type Browser = "in-app" | "samsung" | "ios-other" | "default";
type Permission = NotificationPermission | "unsupported";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    __installPrompt?: BeforeInstallPromptEvent | null;
  }
}

// ── Reading the phone's state ─────────────────────────────────

const noSubscribe = () => () => {};

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  // iPads report themselves as Macs; touch support gives them away.
  if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
    return "ios";
  }
  return /Android/i.test(ua) ? "android" : "other";
}

function detectBrowser(): Browser {
  const ua = navigator.userAgent;
  // Browsers built into other apps (Facebook, Instagram, Google app, Android web views)
  // can't add to the home screen or show notifications.
  if (/FBAN|FBAV|FB_IAB|Instagram|Messenger|Snapchat|LinkedInApp|Line\/|GSA\/|; wv\)/i.test(ua)) {
    return "in-app";
  }
  if (/SamsungBrowser/i.test(ua)) return "samsung";
  if (/CriOS|FxiOS|EdgiOS/.test(ua)) return "ios-other";
  return "default";
}

/** Safari's major version from "Version/26.1 … Safari", or 0 if unknown. */
function safariVersion(): number {
  const match = navigator.userAgent.match(/Version\/(\d+)/);
  return match ? Number(match[1]) : 0;
}

const STANDALONE = "(display-mode: standalone)";

function subscribeStandalone(onChange: () => void) {
  const mq = window.matchMedia(STANDALONE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function readStandalone(): boolean {
  return (
    window.matchMedia(STANDALONE).matches ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

// Re-check permission when it changes or when the person comes back from Settings.
function subscribePermission(onChange: () => void) {
  window.addEventListener("focus", onChange);
  document.addEventListener("visibilitychange", onChange);
  let status: PermissionStatus | null = null;
  navigator.permissions
    ?.query({ name: "notifications" as PermissionName })
    .then((s) => {
      status = s;
      s.addEventListener("change", onChange);
    })
    .catch(() => {});
  return () => {
    window.removeEventListener("focus", onChange);
    document.removeEventListener("visibilitychange", onChange);
    status?.removeEventListener("change", onChange);
  };
}

function readPermission(): Permission {
  return typeof Notification === "undefined" ? "unsupported" : Notification.permission;
}

// The install prompt is captured by a script in the root layout (it can fire
// before React loads) and announced with an "installpromptchange" event.
function subscribeInstallPrompt(onChange: () => void) {
  window.addEventListener("installpromptchange", onChange);
  return () => window.removeEventListener("installpromptchange", onChange);
}

function setInstallPrompt(e: BeforeInstallPromptEvent | null) {
  window.__installPrompt = e;
  window.dispatchEvent(new Event("installpromptchange"));
}

// ── Shared setup state ────────────────────────────────────────

function useSetup(memberToken: string, hasInstalled: boolean, hasNotifications: boolean) {
  const platform = useSyncExternalStore<Platform | null>(noSubscribe, detectPlatform, () => null);
  const browser = useSyncExternalStore<Browser | null>(noSubscribe, detectBrowser, () => null);
  const standalone = useSyncExternalStore(subscribeStandalone, readStandalone, () => false);
  const permission = useSyncExternalStore<Permission | null>(
    subscribePermission,
    readPermission,
    () => null
  );
  const installPrompt = useSyncExternalStore(
    subscribeInstallPrompt,
    () => window.__installPrompt ?? null,
    () => null
  );

  const [justInstalled, setJustInstalled] = useState(false);
  const [token, setToken] = useState<"unknown" | "saved" | "failed">(
    hasNotifications ? "saved" : "unknown"
  );
  const [busy, setBusy] = useState(false);
  // Shown under the button when a tap didn't bring up the phone's Allow prompt.
  const [nudge, setNudge] = useState(false);
  // Briefly true after accepting the install, while Chrome finishes its own
  // install screens — asking for notifications then can be silently ignored.
  const [installing, setInstalling] = useState(false);
  const [, rerender] = useState(0);

  const log = (event: string, detail: Record<string, string | number | boolean | null>) => {
    logSetupEvent(memberToken, event, {
      ...detail,
      platform: platform ?? "unknown",
      browser: browser ?? "unknown",
      standalone,
    });
  };

  // Remember who this phone belongs to, so "/" can reopen their page.
  useEffect(() => {
    try {
      localStorage.setItem("member_token", memberToken);
    } catch {}
  }, [memberToken]);

  // The service worker is needed for both installing and notifications.
  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
  }, []);

  // Opened from the home screen → it's installed (📲 for the organizer).
  useEffect(() => {
    if (standalone && !hasInstalled) markMemberInstalled(memberToken);
  }, [standalone, hasInstalled, memberToken]);

  // Android Chrome only offers "Install app" when the app is NOT installed — so
  // if it's offered to someone we thought had it, they uninstalled it. Clear 📲
  // so they're asked again. (Android only: a computer would offer its own install
  // even when the app is on their phone.)
  const uninstalled = platform === "android" && !standalone && hasInstalled && installPrompt !== null;
  useEffect(() => {
    if (uninstalled) markMemberUninstalled(memberToken);
  }, [uninstalled, memberToken]);

  useEffect(() => {
    const onInstalled = () => {
      setJustInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener("appinstalled", onInstalled);
    return () => window.removeEventListener("appinstalled", onInstalled);
  }, []);

  const saveToken = useCallback(async () => {
    const fcmToken = await getFcmToken();
    if (fcmToken) await saveMemberFcmToken(memberToken, fcmToken);
    return Boolean(fcmToken);
  }, [memberToken]);

  // Permission already granted (now or on an earlier visit): make sure the
  // current push token is saved — tokens can change over time.
  useEffect(() => {
    if (permission !== "granted") return;
    let cancelled = false;
    saveToken().then((ok) => {
      if (!cancelled) setToken(ok ? "saved" : "failed");
    });
    return () => {
      cancelled = true;
    };
  }, [permission, saveToken]);

  async function enableNotifications() {
    const started = Date.now();
    setBusy(true);
    setNudge(false);
    // Never leave the button stuck if the phone doesn't answer.
    const unstick = setTimeout(() => {
      setBusy(false);
      setNudge(true);
      log("notify_no_answer", { ms: 4000 });
    }, 4000);

    let result: string;
    try {
      // Must be the first thing after the tap — phones ignore it otherwise.
      result = await Notification.requestPermission();
    } catch (e) {
      result = `error: ${e instanceof Error ? e.message : String(e)}`.slice(0, 120);
    }
    clearTimeout(unstick);
    log("notify_tap", { result, ms: Date.now() - started });

    if (result === "granted") {
      const ok = await saveToken();
      setToken(ok ? "saved" : "failed");
      log(ok ? "token_saved" : "token_failed", {});
    } else if (result === "default" || result.startsWith("error")) {
      // The phone didn't show its prompt (or it was closed without answering).
      setNudge(true);
    }
    setBusy(false);
    rerender((n) => n + 1);
  }

  async function retryToken() {
    setBusy(true);
    setToken((await saveToken()) ? "saved" : "failed");
    setBusy(false);
  }

  /** One tap: opens the browser's own "Install app?" dialog (Android / desktop Chrome). */
  async function install() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    log("install_tap", { outcome });
    setInstallPrompt(null); // a prompt can only be used once
    if (outcome === "accepted") {
      setInstalling(true);
      setTimeout(() => {
        setInstalling(false);
        setJustInstalled(true);
      }, 2500);
    }
  }

  const ready = platform !== null && browser !== null && permission !== null;
  const installed = standalone || justInstalled || (hasInstalled && !uninstalled);
  const notificationsOn = permission === "granted" && token === "saved";
  // iPhones only allow notifications from the home-screen app; in-app browsers never do.
  const canNotifyHere = !(platform === "ios" && !standalone) && browser !== "in-app";

  return {
    ready,
    platform: platform ?? "other",
    browser: browser ?? "default",
    standalone,
    permission: permission ?? "unsupported",
    installPrompt,
    justInstalled,
    token,
    busy,
    nudge,
    installing,
    installed,
    notificationsOn,
    canNotifyHere,
    hasInstalled: hasInstalled && !uninstalled,
    hasNotifications,
    install,
    enableNotifications,
    retryToken,
    recheck: () => rerender((n) => n + 1),
  };
}

type Setup = ReturnType<typeof useSetup>;
type PopupKind = "install" | "notify";

// ── Component ─────────────────────────────────────────────────

interface Props {
  memberToken: string;
  hasInstalled: boolean;
  hasNotifications: boolean;
  /** The draw is ready: show nothing (the page shows only the "draw is ready"
   *  card), but keep running so the push token still gets refreshed. */
  drawReady?: boolean;
  /** Shown above the setup steps while setting up (e.g. "Get ready for Secret
   *  Santa!"); replaced by the waiting card once everything is done. */
  intro?: React.ReactNode;
}

export function SetupGuide({ memberToken, hasInstalled, hasNotifications, drawReady, intro }: Props) {
  const s = useSetup(memberToken, hasInstalled, hasNotifications);
  // "Not now" hides a pop-up until the next visit.
  const [hidden, setHidden] = useState<Record<PopupKind, boolean>>({
    install: false,
    notify: false,
  });

  if (drawReady) return null;
  // Before the phone's state is known (and on the server): the intro alone.
  if (!s.ready) return <>{intro}</>;

  // Already set up in the home-screen app, but looking at this page in the
  // browser (iPhones keep the app's notification permission separate).
  const setUpElsewhere =
    !s.standalone && s.hasInstalled && s.hasNotifications && s.permission !== "granted";

  const wantsInstall =
    !s.installed &&
    !s.standalone &&
    // On a computer with no install button there's nothing useful to show.
    (s.platform !== "other" || s.installPrompt !== null || s.browser === "in-app");
  const wantsNotify =
    !s.notificationsOn &&
    s.canNotifyHere &&
    !setUpElsewhere &&
    // Permission granted and still saving the token: nothing to ask.
    !(s.permission === "granted" && s.token !== "failed");

  const popup: PopupKind | null = s.installing
    ? null
    : wantsInstall && !hidden.install
      ? "install"
      : wantsNotify && !hidden.notify
        ? "notify"
        : null;

  const open = (kind: PopupKind) => setHidden((h) => ({ ...h, [kind]: false }));
  const close = (kind: PopupKind) => setHidden((h) => ({ ...h, [kind]: true }));

  const allSet = s.installed && s.notificationsOn;

  return (
    <>
      {!allSet && intro}
      <Checklist
        s={s}
        setUpElsewhere={setUpElsewhere}
        onShowInstall={() => open("install")}
        onShowNotify={() => open("notify")}
      />
      {popup === "install" && <InstallPopup s={s} onClose={() => close("install")} />}
      {popup === "notify" && <NotifyPopup s={s} onClose={() => close("notify")} />}
    </>
  );
}

// ── Pop-ups ───────────────────────────────────────────────────

function InstallPopup({ s, onClose }: { s: Setup; onClose: () => void }) {
  const browserName = s.platform === "ios" ? "Safari" : "Chrome";

  if (s.browser === "in-app") {
    const here = typeof window === "undefined" ? "" : `${location.host}${location.pathname}`;
    const openUrl =
      s.platform === "ios"
        ? `x-safari-https://${here}`
        : `intent://${here}#Intent;scheme=https;package=com.android.chrome;end`;
    return (
      <Sheet onClose={onClose} icon="🧭" title={`Open in ${browserName}`}>
        <Hint>
          This link opened inside another app, which can&apos;t add Secret Santa to your home
          screen. Open it in {browserName} first.
        </Hint>
        <PrimaryLink href={openUrl}>Open in {browserName}</PrimaryLink>
        <Hint>
          Didn&apos;t work? Tap <Key><Ellipsis size={12} /></Key> or{" "}
          <Key><EllipsisVertical size={12} /></Key> in the corner and choose{" "}
          <B>Open in {browserName}</B> (or <B>Open in browser</B>).
        </Hint>
      </Sheet>
    );
  }

  // Android / computer Chrome: our button opens the browser's own install dialog.
  if (s.installPrompt) {
    return (
      <Sheet onClose={onClose} icon={<AppIcon />} title="Add Secret Santa to your home screen">
        <Hint>One tap, and it&apos;s there like a normal app.</Hint>
        <PrimaryButton onClick={s.install}>📲 Add to home screen</PrimaryButton>
        <Hint>Then tap <B>Install</B> when your phone asks.</Hint>
      </Sheet>
    );
  }

  if (s.platform === "ios") {
    const otherBrowser = s.browser === "ios-other";
    // Safari 26 (iOS 26) moved Share out of the bottom bar into the ≡ menu
    // next to the web address. Older Safari still has Share in the bottom bar.
    const newSafari = !otherBrowser && safariVersion() >= 26;
    const steps: React.ReactNode[] = [];
    if (otherBrowser) {
      steps.push(
        <>
          Tap the <B>Share</B> button <Key><Share size={12} /></Key> next to the web address.
        </>
      );
    } else if (newSafari) {
      steps.push(
        <>
          Tap <Key><Menu size={12} /></Key> on the left of the web address, at the bottom of the
          screen.
        </>,
        <>
          Tap <B>Share</B> <Key><Share size={12} /></Key>.
        </>
      );
    } else {
      steps.push(
        <>
          Tap the <B>Share</B> button <Key><Share size={12} /></Key> at the bottom of the screen.{" "}
          <Muted>
            (Don&apos;t see it? Tap <Key><Menu size={12} /></Key> next to the web address, then{" "}
            <B>Share</B>.)
          </Muted>
        </>
      );
    }
    steps.push(
      <>
        Scroll down and tap <B>Add to Home Screen</B>.
        <MockRow>
          <span>Add to Home Screen</span>
          <SquarePlus size={18} />
        </MockRow>
      </>,
      <>
        Tap <B>Add</B> at the top right. <Muted>(Keep “Open as Web App” on if you see it.)</Muted>
        <MockHeader />
      </>,
      <>
        Open <B>Secret Santa</B> from your home screen:
        <div className="flex items-center gap-2 mt-1.5">
          <AppIcon size={36} />
          <Muted>Look for this icon</Muted>
        </div>
      </>
    );
    return (
      <Sheet onClose={onClose} icon={<AppIcon />} title="Add Secret Santa to your home screen">
        <Hint>Takes 10 seconds. Your iPhone needs this before it can send you notifications.</Hint>
        {steps.map((step, i) => (
          <TutorialStep key={i} n={i + 1}>
            {step}
          </TutorialStep>
        ))}
        <BouncingArrow />
      </Sheet>
    );
  }

  // Android without the install button (another browser, or Chrome isn't offering it).
  const samsung = s.browser === "samsung";
  return (
    <Sheet onClose={onClose} icon={<AppIcon />} title="Add Secret Santa to your home screen">
      <TutorialStep n={1}>
        {samsung ? (
          <>
            Tap the menu <Key><Menu size={12} /></Key> at the bottom right.
          </>
        ) : (
          <>
            Tap the menu <Key><EllipsisVertical size={12} /></Key> at the top right.
          </>
        )}
      </TutorialStep>
      <TutorialStep n={2}>
        {samsung ? (
          <>
            Tap <B>Add page to</B> → <B>Home screen</B>.
          </>
        ) : (
          <>
            Tap <B>Add to home screen</B> (or <B>Install app</B>).
          </>
        )}
      </TutorialStep>
      <TutorialStep n={3}>
        Tap <B>Install</B> (or <B>Add</B>), then open <B>Secret Santa</B> from your home screen.
      </TutorialStep>
    </Sheet>
  );
}

function NotifyPopup({ s, onClose }: { s: Setup; onClose: () => void }) {
  if (s.permission === "unsupported") {
    return (
      <Sheet onClose={onClose} icon="📱" title="Your phone needs an update">
        <Hint>
          {s.platform === "ios" ? (
            <>
              Notifications need iOS 16.4 or newer. Open <B>Settings</B> → <B>General</B> →{" "}
              <B>Software Update</B>, then open Secret Santa again.
            </>
          ) : (
            <>This browser can&apos;t show notifications. Open your link in Chrome or Safari.</>
          )}
        </Hint>
      </Sheet>
    );
  }

  if (s.permission === "denied") {
    return (
      <Sheet onClose={onClose} icon="🔕" title="Notifications are blocked">
        <Hint>You&apos;ll miss the moment the draw happens. Here&apos;s how to turn them back on:</Hint>
        <BlockedHelp platform={s.platform} standalone={s.standalone} />
        <PrimaryButton onClick={s.recheck}>
          <RefreshCw size={15} /> I&apos;ve turned them on
        </PrimaryButton>
      </Sheet>
    );
  }

  if (s.permission === "granted") {
    // Only reached when saving the token failed.
    return (
      <Sheet onClose={onClose} icon="🔔" title="Almost done">
        <Hint>Notifications are allowed, but setup didn&apos;t finish.</Hint>
        <PrimaryButton onClick={s.retryToken} disabled={s.busy}>
          <RefreshCw size={15} /> {s.busy ? "Finishing…" : "Finish setup"}
        </PrimaryButton>
      </Sheet>
    );
  }

  return (
    <Sheet
      onClose={onClose}
      icon={<BellRing size={34} color="#FFD93D" />}
      title="Turn on notifications"
    >
      <Hint>
        So we can tell you the moment the draw happens. We only send Secret Santa news — nothing
        else.
      </Hint>
      <PrimaryButton onClick={s.enableNotifications} disabled={s.busy}>
        <Bell size={15} /> {s.busy ? "Look for the pop-up…" : "Allow notifications"}
      </PrimaryButton>
      {s.nudge ? <NoPromptHint /> : <Hint>Then tap <B>Allow</B> when your phone asks.</Hint>}
    </Sheet>
  );
}

// ── Checklist (always on the page until both are done) ────────

function Checklist({
  s,
  setUpElsewhere,
  onShowInstall,
  onShowNotify,
}: {
  s: Setup;
  setUpElsewhere: boolean;
  onShowInstall: () => void;
  onShowNotify: () => void;
}) {
  // Celebrate only what gets done during this visit. Notifications count as done
  // at load if they were on before (the push token is re-saved on every visit).
  const notifyDoneAtLoad = s.permission === "granted" && s.hasNotifications;
  const [startedInstalled] = useState(s.installed);
  const [startedNotify] = useState(s.notificationsOn || notifyDoneAtLoad);
  const justInstalled = s.installed && !startedInstalled;
  const justNotify = s.notificationsOn && !startedNotify;

  // All done: the waiting stage replaces the setup steps.
  if (s.installed && s.notificationsOn) {
    const celebrate = justInstalled || justNotify;
    return (
      <div
        className={`relative text-center space-y-3 w-full max-w-xs ${celebrate ? "ss-rise" : ""}`}
        style={{
          border: "1px dashed rgba(184, 208, 240, 0.2)",
          borderRadius: 14,
          padding: "28px 20px",
        }}
      >
        {celebrate && <ConfettiBurst />}
        <div className="text-5xl">
          <span className="ss-bob">🎅</span>
        </div>
        <p className="relative text-base font-bold text-white">
          You&apos;re all set!{" "}
          {celebrate ? <span className="ss-pop inline-block">🎉</span> : "🎉"}
        </p>
        <p className="relative" style={{ fontSize: 14, color: "rgba(184, 208, 240, 0.75)" }}>
          Santa is preparing the draw. We&apos;ll send you a notification the moment it&apos;s
          ready. Nothing to do until then.
        </p>
      </div>
    );
  }

  if (setUpElsewhere) {
    return (
      <Card>
        <p className="text-sm font-semibold text-white">✓ You&apos;re all set up</p>
        <Hint>Open the Secret Santa app from your home screen.</Hint>
      </Card>
    );
  }

  const iosNeedsInstallFirst = s.platform === "ios" && !s.standalone;

  return (
    <Card>
      <div className="space-y-0.5">
        <p className="text-sm font-bold text-white">Two quick steps</p>
        <Hint>So you get a notification the moment it&apos;s time — no need to check back.</Hint>
      </div>

      <Step
        number={1}
        done={s.installed}
        celebrate={justInstalled}
        title="Add Secret Santa to your home screen"
      >
        {s.installing ? (
          <Hint>Installing…</Hint>
        ) : s.installed ? (
          s.justInstalled && !s.standalone ? (
            <Hint>Done! You can open it from your home screen.</Hint>
          ) : null
        ) : s.installPrompt ? (
          <PrimaryButton onClick={s.install}>📲 Add to home screen</PrimaryButton>
        ) : s.platform === "other" && s.browser !== "in-app" ? (
          <Hint>Open your link on your phone — that&apos;s where the notification arrives.</Hint>
        ) : (
          <SmallButton onClick={onShowInstall}>Show me how</SmallButton>
        )}
      </Step>

      <Step
        number={2}
        done={s.notificationsOn}
        celebrate={justNotify}
        locked={!s.canNotifyHere}
        title="Turn on notifications"
      >
        {s.notificationsOn ? null : s.browser === "in-app" ? (
          <Hint>Do step 1 first.</Hint>
        ) : iosNeedsInstallFirst ? (
          <Hint>
            After step 1, open Secret Santa from your home screen — iPhones only allow
            notifications from there.
          </Hint>
        ) : s.permission === "default" ? (
          <>
            <PrimaryButton onClick={s.enableNotifications} disabled={s.busy}>
              <Bell size={15} /> {s.busy ? "Look for the pop-up…" : "Turn on notifications"}
            </PrimaryButton>
            {s.nudge && <NoPromptHint />}
          </>
        ) : s.permission === "granted" && s.token !== "failed" ? (
          <Hint>Finishing setup…</Hint>
        ) : (
          <SmallButton onClick={onShowNotify}>
            {s.permission === "denied" ? "Blocked — show me how to fix it" : "Show me how"}
          </SmallButton>
        )}
      </Step>
    </Card>
  );
}

// ── Platform-specific help ────────────────────────────────────

function NoPromptHint() {
  return (
    <p style={{ fontSize: 13, color: "#FFD93D" }}>
      Nothing popped up? Wait a second and tap again. If you see a small 🔔 next to the web
      address, tap it and choose <B>Allow</B>.
    </p>
  );
}

function BlockedHelp({ platform, standalone }: { platform: Platform; standalone: boolean }) {
  if (platform === "ios") {
    return (
      <>
        <TutorialStep n={1}>Open your iPhone&apos;s <B>Settings</B> app.</TutorialStep>
        <TutorialStep n={2}>
          Tap <B>Notifications</B>, then <B>Secret Santa</B>.
        </TutorialStep>
        <TutorialStep n={3}>
          Turn on <B>Allow Notifications</B>, then come back here.
        </TutorialStep>
      </>
    );
  }
  if (platform === "android" && standalone) {
    return (
      <>
        <TutorialStep n={1}>
          Press and hold the <B>Secret Santa</B> icon on your home screen.
        </TutorialStep>
        <TutorialStep n={2}>
          Tap <B>App info</B> → <B>Notifications</B>.
        </TutorialStep>
        <TutorialStep n={3}>Turn them on, then come back here.</TutorialStep>
      </>
    );
  }
  if (platform === "android") {
    return (
      <>
        <TutorialStep n={1}>Tap the icon to the left of the web address.</TutorialStep>
        <TutorialStep n={2}>
          Tap <B>Permissions</B> → <B>Notifications</B> → <B>Allow</B>.
        </TutorialStep>
        <TutorialStep n={3}>Come back here.</TutorialStep>
      </>
    );
  }
  return (
    <Hint>
      Click the icon to the left of the web address and allow notifications for this site.
    </Hint>
  );
}

// ── Building blocks ───────────────────────────────────────────

function Sheet({
  icon,
  title,
  onClose,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 animate-in fade-in duration-200"
      style={{ background: "rgba(0, 0, 0, 0.6)" }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-sm max-h-[92vh] overflow-y-auto text-left space-y-4 p-5 animate-in slide-in-from-bottom-8 duration-300"
        style={{
          background: "#111E38",
          border: "1px solid rgba(184, 208, 240, 0.2)",
          borderRadius: 20,
          boxShadow: "0 -10px 50px rgba(0, 0, 0, 0.5)",
        }}
      >
        <div className="flex flex-col items-center text-center gap-2">
          <div className="text-4xl leading-none">{icon}</div>
          <p className="text-lg font-extrabold text-white">{title}</p>
        </div>
        {children}
        <button
          onClick={onClose}
          className="w-full py-1 text-sm"
          style={{ color: "rgba(184, 208, 240, 0.5)" }}
        >
          Not now
        </button>
      </div>
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="w-full max-w-xs space-y-4 text-left p-4"
      style={{
        background: "rgba(184, 208, 240, 0.08)",
        border: "1px solid rgba(184, 208, 240, 0.15)",
        borderRadius: 14,
      }}
    >
      {children}
    </div>
  );
}

function Step({
  number,
  done,
  locked = false,
  celebrate = false,
  title,
  children,
}: {
  number: number;
  done: boolean;
  locked?: boolean;
  /** Just finished during this visit: the check pops in. */
  celebrate?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3" style={{ opacity: locked && !done ? 0.55 : 1 }}>
      <NumberBadge done={done} pop={celebrate}>
        {number}
      </NumberBadge>
      <div className="flex-1 min-w-0 space-y-2">
        <p
          className="text-sm font-semibold"
          style={{ color: done ? "#6BCB77" : "white", paddingTop: 2 }}
        >
          {title}
        </p>
        {children}
      </div>
    </div>
  );
}

function TutorialStep({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <NumberBadge>{n}</NumberBadge>
      <div className="flex-1 min-w-0" style={{ fontSize: 14, color: "rgba(184, 208, 240, 0.85)", paddingTop: 2 }}>
        {children}
      </div>
    </div>
  );
}

function NumberBadge({
  done = false,
  pop = false,
  children,
}: {
  done?: boolean;
  pop?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center font-bold ${pop && done ? "ss-pop" : ""}`}
      style={{
        width: 24,
        height: 24,
        borderRadius: "50%",
        fontSize: 12,
        background: done ? "#6BCB77" : "rgba(255, 217, 61, 0.15)",
        color: done ? "#0A1324" : "#FFD93D",
      }}
    >
      {done ? <Check size={14} strokeWidth={3} /> : children}
    </div>
  );
}

/** Looks like the row in the iPhone share sheet. */
function MockRow({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="flex items-center justify-between mt-1.5 px-3 py-2.5"
      style={{ background: "#F2F2F7", color: "#000", borderRadius: 10, fontSize: 14 }}
    >
      {children}
    </div>
  );
}

/** Looks like the top of the iPhone "Add to Home Screen" screen. */
function MockHeader() {
  return (
    <div
      className="flex items-center justify-between mt-1.5 px-3 py-2.5"
      style={{ background: "#F2F2F7", borderRadius: 10, fontSize: 14 }}
    >
      <span style={{ color: "#007AFF" }}>Cancel</span>
      <span className="font-semibold" style={{ color: "#000" }}>
        Add to Home Screen
      </span>
      <span className="font-bold" style={{ color: "#007AFF" }}>
        Add
      </span>
    </div>
  );
}

function AppIcon({ size = 44 }: { size?: number }) {
  return (
    <Image
      src="/icon-192.png"
      alt="Secret Santa app icon"
      width={size}
      height={size}
      style={{ borderRadius: size * 0.22, display: "inline-block" }}
    />
  );
}

function BouncingArrow() {
  return (
    <div className="flex justify-center animate-bounce" aria-hidden="true">
      <span style={{ color: "#FFD93D", fontSize: 18 }}>▼</span>
    </div>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p style={{ fontSize: 13, color: "rgba(184, 208, 240, 0.7)" }}>{children}</p>;
}

function Muted({ children }: { children: React.ReactNode }) {
  return <span style={{ color: "rgba(184, 208, 240, 0.5)", fontSize: 12 }}>{children}</span>;
}

function B({ children }: { children: React.ReactNode }) {
  return <span className="font-semibold text-white">{children}</span>;
}

function Key({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="inline-flex items-center justify-center align-middle px-1.5 py-0.5 rounded text-xs font-semibold"
      style={{ background: "rgba(184, 208, 240, 0.15)", color: "#B8D0F0" }}
    >
      {children}
    </span>
  );
}

const primaryStyle: React.CSSProperties = {
  background: "linear-gradient(135deg, #3A62A8, #1E3A6A)",
  border: "1px solid rgba(184, 208, 240, 0.3)",
  borderRadius: 12,
  color: "white",
  fontSize: 15,
  padding: "12px 16px",
};

function PrimaryButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="w-full flex items-center justify-center gap-2 font-bold"
      style={primaryStyle}
    >
      {children}
    </button>
  );
}

function PrimaryLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} className="w-full flex items-center justify-center gap-2 font-bold" style={primaryStyle}>
      {children}
    </a>
  );
}

function SmallButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs"
      style={{
        background: "rgba(184, 208, 240, 0.08)",
        border: "1px solid rgba(184, 208, 240, 0.15)",
        color: "#B8D0F0",
      }}
    >
      {children}
    </button>
  );
}
