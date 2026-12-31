import os from 'node:os';
import { fileURLToPath, URL } from 'node:url';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { defineConfig } from 'vite';

const page = (name: string): string => fileURLToPath(new URL(name, import.meta.url));

/** LAN IPv4 of this PC (e.g. 192.168.1.20): the QR must point here, not to localhost, for the phone to connect. */
function lanAddress(): string {
  if (process.env.TP_LAN_IP) return process.env.TP_LAN_IP; // manual override if the wrong adapter is picked
  const skip = /virtual|vethernet|vmware|vmnet|loopback|tailscale|zerotier|docker|wsl|hyper-v|bluetooth|meta/i;
  const nets = os.networkInterfaces();
  let fallback = '';
  for (const [name, list] of Object.entries(nets)) {
    if (skip.test(name)) continue;
    for (const n of list ?? []) {
      if (n.family !== 'IPv4' || n.internal) continue;
      if (n.address.startsWith('169.254.')) continue; // link-local: no router, phone unreachable
      if (n.address.startsWith('192.168.') || n.address.startsWith('10.') || /^172\.(1[6-9]|2\d|3[01])\./.test(n.address)) return n.address;
      if (!fallback) fallback = n.address;
    }
  }
  return fallback;
}

const PHONE_PORT = 5443;

export default defineConfig(({ mode }) => {
  // `npm run dev` (PC): plain HTTP on localhost, so the local preview / desktop app keeps working.
  // `npm run phone` (phone): HTTPS on the LAN on port 5443, because phone motion sensors require a secure context.
  const phone = mode === 'phone';
  const lanIp = lanAddress();
  return {
    plugins: phone ? [basicSsl()] : [],
    define: {
      __LAN_IP__: JSON.stringify(lanIp),
      // Where the QR sends the phone when the PC page is on localhost/http: the phone HTTPS server.
      __PHONE_ORIGIN__: JSON.stringify(phone ? '' : `https://${lanIp}:${PHONE_PORT}`),
    },
    resolve: {
      dedupe: ['three'],
      alias: {
        // N8AO's bundle imports `Pass` from pmndrs/postprocessing only for N8AOPostPass, which this project does
        // not use (we use N8AOPass with three's EffectComposer). That package does not support three 0.188, so
        // the unused import points to a one-line re-export of three's Pass instead (src/render/postprocessingShim.ts).
        postprocessing: fileURLToPath(new URL('./src/render/postprocessingShim.ts', import.meta.url)),
      },
    },
    server: phone
      ? { host: '0.0.0.0', port: PHONE_PORT, strictPort: true }
      : { host: '127.0.0.1', port: 5173, strictPort: true },
    preview: { host: '127.0.0.1', port: 4173 },
    build: {
      target: 'es2022',
      rolldownOptions: {
        input: {
          main: page('index.html'),
          controller: page('controller.html'),
          mocap: page('mocap-preview.html'),
          movimento: page('movimento.html'),
        },
      },
    },
  };
});
