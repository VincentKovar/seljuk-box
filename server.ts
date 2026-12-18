import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const ROOT_DIR = process.cwd();
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'data', 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/webm',
  'audio/aac',
  'audio/mp4',
  'video/mp4',
  'video/webm',
  'video/ogg',
]);

const EXT_MAP: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/ogg': '.ogg',
  'audio/webm': '.webm',
  'audio/aac': '.aac',
  'audio/mp4': '.m4a',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/ogg': '.ogv',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = EXT_MAP[file.mimetype] || '.bin';
    const token = crypto.randomBytes(12).toString('hex');
    cb(null, `asset-${Date.now()}-${token}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25 MB max
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Upload audio, video, or image assets.'));
    }
  },
});

function inferDestinationType(mime: string): 'audio' | 'video' | 'art' {
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.startsWith('video/')) return 'video';
  return 'art';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Serve designer-uploaded assets with safe headers
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      fallthrough: false,
      setHeaders: (res, filePath) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        if (filePath.endsWith('.svg')) {
          res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
        }
      },
    }),
  );

  // Health endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Upload media asset (audio, video, art) for puzzle chapter destinations
  app.post('/api/upload', (req: Request, res: Response) => {
    upload.single('file')(req, res, (err: unknown) => {
      if (err) {
        const message = err instanceof Error ? err.message : 'Upload failed';
        res.status(400).json({ error: message });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No file provided.' });
        return;
      }
      const mediaType = inferDestinationType(req.file.mimetype);
      res.json({
        url: `/uploads/${req.file.filename}`,
        filename: req.file.filename,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        mediaType,
      });
    });
  });

  // List uploaded media assets for quick reuse inside Designer Studio
  app.get('/api/uploads', (_req: Request, res: Response) => {
    try {
      const files = fs
        .readdirSync(UPLOADS_DIR)
        .filter((f) => /^[a-zA-Z0-9._\-]+$/.test(f))
        .map((name) => {
          const stat = fs.statSync(path.join(UPLOADS_DIR, name));
          const ext = path.extname(name).toLowerCase();
          let mediaType: 'audio' | 'video' | 'art' = 'art';
          if (['.mp3', '.wav', '.ogg', '.aac', '.m4a'].includes(ext)) mediaType = 'audio';
          else if (['.mp4', '.webm', '.ogv'].includes(ext)) mediaType = 'video';
          return {
            filename: name,
            url: `/uploads/${name}`,
            size: stat.size,
            createdAt: stat.birthtimeMs || stat.mtimeMs,
            mediaType,
          };
        })
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 50);
      res.json({ files });
    } catch {
      res.status(500).json({ error: 'Failed to list uploaded assets.' });
    }
  });

  // Delete an uploaded asset safely
  app.delete('/api/uploads/:filename', (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    if (!/^asset-[0-9]+-[a-f0-9]+\.[a-z0-9]+$/.test(filename)) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }
    const target = path.resolve(UPLOADS_DIR, filename);
    if (!target.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
    res.json({ ok: true });
  });

  // Mount Vite middleware in dev or serve built assets in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
