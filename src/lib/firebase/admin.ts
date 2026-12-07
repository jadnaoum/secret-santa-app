import { initializeApp, getApps, cert, type App } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";

export function getAdminApp(): App {
  if (getApps().length > 0) return getApps()[0];

  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON!);

  return initializeApp({
    credential: cert(serviceAccount),
  });
}

export type PushResult = "sent" | "invalid-token" | "failed";

/**
 * Sends a push notification. Never throws — a failed notification shouldn't break the draw.
 * Returns "invalid-token" when the device token is dead (app uninstalled, permission
 * revoked, token rotated) so the caller can delete it.
 *
 * Uses a `notification` payload: the Firebase SDK in sw.js displays it, and sw.js's
 * own tap handler opens `url` (also sent in `data` as a fallback).
 */
export async function sendPushNotification(
  fcmToken: string,
  payload: { title: string; body: string; url: string }
): Promise<PushResult> {
  try {
    await getMessaging(getAdminApp()).send({
      token: fcmToken,
      notification: {
        title: payload.title,
        body: payload.body,
      },
      data: { url: payload.url },
      webpush: {
        notification: {
          icon: "/icon-192.png",
        },
        fcmOptions: {
          link: payload.url,
        },
      },
    });
    return "sent";
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (
      code === "messaging/registration-token-not-registered" ||
      code === "messaging/invalid-registration-token"
    ) {
      return "invalid-token";
    }
    console.error("Failed to send push notification:", code ?? err);
    return "failed";
  }
}
