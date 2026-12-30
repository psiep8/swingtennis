// Controller URL helpers (pure, no DOM): the QR opens controller.html on the same host and port as the PC page,
// but when the PC page is on localhost the phone cannot follow it, so the loopback address is replaced by the
// PC's LAN IP (192.168.x.x, 10.x.x.x, ...) baked in by vite.config.ts (define __LAN_IP__).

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
