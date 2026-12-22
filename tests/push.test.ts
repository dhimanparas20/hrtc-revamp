import { expect, it } from "vitest";
import { isPushEndpoint } from "@/lib/push/types";

it.each(["https://fcm.googleapis.com/fcm/send/abc", "https://updates.push.services.mozilla.com/wpush/v2/abc", "https://web.push.apple.com/abc", "https://wns2-pn1p.notify.windows.com/w/?token=abc"])("sends to %s", (url) => expect(isPushEndpoint(url)).toBe(true));

it.each(["http://fcm.googleapis.com/x", "https://localhost/x", "https://169.254.169.254/latest", "https://fcm.googleapis.com.evil.example/x", "https://fcm.googleapis.com:8443/x", "https://a@fcm.googleapis.com/x", "https://evilpush.apple.com/x", "nonsense"])("refuses %s", (url) => expect(isPushEndpoint(url)).toBe(false));
