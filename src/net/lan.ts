// Controller URL helpers (pure, no DOM): the QR opens controller.html on the phone HTTPS server on the LAN,
// because (1) the phone cannot reach the PC's localhost and (2) motion sensors need a secure context (HTTPS).
// vite.config.ts bakes in the PC LAN IP (__LAN_IP__) and the phone server origin (__PHONE_ORIGIN__).

export const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '::1', '[::1]'];

/** Replace a loopback host with the PC LAN address (leaves every other host and the protocol/port untouched). */
export function lanUrl(href: string, lanIp: string): string {
  if (!lanIp) return href;
  try {
    const url = new URL(href);
    if (LOOPBACK_HOSTS.includes(url.hostname)) url.hostname = lanIp;
    return url.toString();
  } catch {
    return href;
  }
}

/** Link that the QR code carries: controller page on the same host (LAN IP, not localhost), with the room id. */
export function controllerUrlOnLan(room: string, base: string, lanIp: string): string {
  const url = new URL('controller.html', base);
  url.searchParams.set('room', room);
  return lanUrl(url.toString(), lanIp);
}

/**
 * URL for the QR in every setup:
 * - PC page on localhost/http (npm run dev): point to the phone HTTPS server (`phoneOrigin`, e.g. https://192.168.1.6:5443).
 * - Phone server itself (https://<lanIp>:5443) or a public HTTPS host: same origin, just add the room.
 * - Any other case: swap loopback for the LAN IP.
 */
export function controllerUrlFor(room: string, base: string, lanIp: string, phoneOrigin = ''): string {
  try {
    const b = new URL(base);
    const local = LOOPBACK_HOSTS.includes(b.hostname) || (!!lanIp && b.hostname === lanIp && b.protocol !== 'https:');
    if (local && phoneOrigin) {
      const u = new URL('controller.html', phoneOrigin);
      u.searchParams.set('room', room);
      return u.toString();
    }
  } catch {
    // fall through to the plain rewrite
  }
  return controllerUrlOnLan(room, base, lanIp);
}
