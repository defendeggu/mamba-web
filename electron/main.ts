import { BrowserWindow, app, protocol, shell } from 'electron';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildServer } from '../server/index.js';

/**
 * Desktop shell for Windows. The page is served from a custom app:// origin
 * whose requests go straight into Fastify via inject(): the same API and
 * static handling as the web build, but without opening a network port
 * (no firewall prompt, no port clashes) and with an origin that stays the
 * same across launches, so localStorage (theme choice) survives restarts.
 */
const SCHEME = 'app';
const ORIGIN = `${SCHEME}://mamba`;

protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

let server: FastifyInstance | undefined;
let mainWindow: BrowserWindow | undefined;

async function handle(request: Request): Promise<Response> {
  if (!server) return new Response('Server nicht bereit', { status: 503 });

  const url = new URL(request.url);
  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key] = value;
  });
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';

  const res = await server.inject({
    method: request.method as 'GET',
    url: url.pathname + url.search,
    headers,
    ...(hasBody ? { payload: Buffer.from(await request.arrayBuffer()) } : {}),
  });

  const out = new Headers();
  for (const [key, value] of Object.entries(res.headers)) {
    if (value === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) out.append(key, String(item));
  }
  const bodyless = res.statusCode === 204 || res.statusCode === 304 || request.method === 'HEAD';
  return new Response(bodyless ? null : res.rawPayload, { status: res.statusCode, headers: out });
}

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1100,
    height: 820,
    minWidth: 480,
    minHeight: 480,
    title: 'Mamba',
    backgroundColor: '#0b0f1a',
    autoHideMenuBar: true,
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  window.setMenuBarVisibility(false);

  // Links such as the licence in the footer open in the default browser.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(ORIGIN)) {
      event.preventDefault();
      if (url.startsWith('https://')) void shell.openExternal(url);
    }
  });

  window.once('ready-to-show', () => window.show());
  window.on('closed', () => {
    mainWindow = undefined;
  });
  void window.loadURL(`${ORIGIN}/`);
  mainWindow = window;
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.on('window-all-closed', () => app.quit());

  app.on('will-quit', () => {
    void server?.close();
  });

  void app.whenReady().then(async () => {
    server = buildServer({
      // %APPDATA%\Mamba\mamba.db - survives updates and uninstall.
      dbFile: join(app.getPath('userData'), 'mamba.db'),
      staticDir: join(app.getAppPath(), 'dist'),
      version: app.getVersion(),
      logLevel: 'warn',
    });
    await server.ready();
    protocol.handle(SCHEME, handle);
    createWindow();
  });
}
