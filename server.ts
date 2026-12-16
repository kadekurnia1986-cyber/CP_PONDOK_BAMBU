import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { createServer as createViteServer } from 'vite';

interface FirebaseAppletConfig {
  projectId?: string;
}

const PORT = Number(process.env.PORT) || 3000;
const MAX_UPLOAD_BYTES = 2_500_000;
const SAFE_FILENAME_RE = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|webp)$/i;
const DATA_URL_RE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;

function loadProjectId(): string {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    throw new Error('firebase-applet-config.json tidak ditemukan.');
  }
  const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseAppletConfig;
  if (!raw.projectId || raw.projectId === 'remixed-project-id') {
    throw new Error('Firebase projectId belum dikonfigurasi.');
  }
  return raw.projectId;
}

const firebaseProjectId = loadProjectId();
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseProjectId });
const adminAuth = getAuth(adminApp);

async function requireVerifiedUser(req: Request): Promise<DecodedIdToken | null> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const idToken = header.slice(7).trim();
  if (!idToken || idToken.length > 8192) {
    return null;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    if (!decoded.uid || decoded.email_verified !== true) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function hasValidImageSignature(mime: string, buf: Buffer): boolean {
  if (buf.length < 12) return false;
  if (mime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mime === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function mimeToExtension(mime: string): 'jpg' | 'png' | 'webp' {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

function extensionToMime(ext: string): string {
  const lower = ext.toLowerCase();
  if (lower === 'png') return 'image/png';
  if (lower === 'webp') return 'image/webp';
  return 'image/jpeg';
}

function resolveSafeUploadPath(uploadRoot: string, filename: string): string | null {
  if (!SAFE_FILENAME_RE.test(filename)) {
    return null;
  }
  const resolved = path.resolve(uploadRoot, filename);
  if (!resolved.startsWith(uploadRoot + path.sep)) {
    return null;
  }
  return resolved;
}

function registerProofRoutes(app: Express, folderName: 'fuel-proofs' | 'wash-proofs') {
  const uploadRoot = path.resolve(process.cwd(), 'uploads', folderName);
  const routeBase = `/api/${folderName}`;
  fs.mkdirSync(uploadRoot, { recursive: true });

  app.post(
    routeBase,
    express.json({ limit: '4mb' }),
    async (req: Request, res: Response) => {
      const user = await requireVerifiedUser(req);
      if (!user) {
        res.status(401).json({ error: 'Autentikasi pengguna terverifikasi diperlukan.' });
        return;
      }

      const body = req.body as { dataUrl?: unknown } | undefined;
      const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl.trim() : '';
      const match = DATA_URL_RE.exec(dataUrl);
      if (!match) {
        res.status(400).json({ error: 'Format gambar tidak valid. Gunakan JPEG, PNG, atau WebP.' });
        return;
      }

      const mime = match[1];
      const base64Payload = match[2];
      const buffer = Buffer.from(base64Payload, 'base64');

      if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
        res.status(413).json({ error: 'Ukuran foto bukti melebihi batas 2,5 MB.' });
        return;
      }

      if (!hasValidImageSignature(mime, buffer)) {
        res.status(400).json({ error: 'Isi file gambar tidak valid atau rusak.' });
        return;
      }

      const ext = mimeToExtension(mime);
      const filename = `${crypto.randomUUID()}.${ext}`;
      const targetPath = resolveSafeUploadPath(uploadRoot, filename);
      if (!targetPath) {
        res.status(400).json({ error: 'Nama file tujuan tidak valid.' });
        return;
      }

      try {
        await fs.promises.writeFile(targetPath, buffer);
        res.status(201).json({ photoUrl: `${routeBase}/${filename}` });
      } catch {
        res.status(500).json({ error: 'Gagal menyimpan foto bukti.' });
      }
    },
  );

  app.get(`${routeBase}/:filename`, async (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    const targetPath = resolveSafeUploadPath(uploadRoot, filename);
    if (!targetPath) {
      res.status(400).json({ error: 'Nama file tidak valid.' });
      return;
    }

    try {
      const stat = await fs.promises.stat(targetPath);
      if (!stat.isFile()) {
        res.status(404).json({ error: 'Foto tidak ditemukan.' });
        return;
      }
      const ext = path.extname(filename).slice(1);
      res.setHeader('Content-Type', extensionToMime(ext));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.sendFile(targetPath);
    } catch {
      res.status(404).json({ error: 'Foto tidak ditemukan.' });
    }
  });

  app.delete(`${routeBase}/:filename`, async (req: Request, res: Response) => {
    const user = await requireVerifiedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Autentikasi pengguna terverifikasi diperlukan.' });
      return;
    }
    const filename = String(req.params.filename || '');
    const targetPath = resolveSafeUploadPath(uploadRoot, filename);
    if (!targetPath) {
      res.status(400).json({ error: 'Nama file tidak valid.' });
      return;
    }
    try {
      await fs.promises.unlink(targetPath);
    } catch {
      // Ignore missing file on cleanup
    }
    res.status(200).json({ ok: true });
  });
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  const httpServer = http.createServer(app);

  registerProofRoutes(app, 'fuel-proofs');
  registerProofRoutes(app, 'wash-proofs');

  app.use((err: Error, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    if ('type' in err && (err as { type?: string }).type === 'entity.too.large') {
      res.status(413).json({ error: 'Ukuran file foto terlalu besar. Maksimal 2,5 MB.' });
      return;
    }
    res.status(400).json({ error: 'Permintaan tidak valid.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`CekArmada server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
