import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  extractBearerToken,
  getAuthMode,
  getEnvAdminPasscode,
  hashPasscode,
  issueSessionToken,
  requireAdmin,
  revokeSessionToken,
  verifyEnvPasscode,
  verifyScryptPasscode,
  verifySessionToken,
} from './server/auth.ts';
import {
  ensureStorageDirs,
  getPublicPortfolio,
  readDatabase,
  UPLOADS_DIR,
  writeDatabase,
} from './server/store.ts';
import type {
  AchievementItem,
  AndroidAppItem,
  CertificationItem,
  ContentStatus,
  PortfolioState,
  ProjectCategory,
  ProjectItem,
} from './src/types/portfolio.ts';

dotenv.config();

const PORT = 3000;
const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'application/pdf': 'pdf',
};

const VALID_SECTIONS: Array<keyof PortfolioState> = [
  'profile',
  'hero',
  'projects',
  'androidApps',
  'education',
  'achievements',
  'certifications',
  'skills',
  'learningInterests',
  'socialLinks',
  'siteSettings',
];

function isSafeString(val: unknown, maxLen = 5000): val is string {
  return typeof val === 'string' && val.length <= maxLen;
}

const VALID_PROJECT_CATEGORIES: ProjectCategory[] = [
  'Web Development',
  'Android Development',
  'AI-Powered Applications',
  'Experimental Projects',
];

const VALID_CONTENT_STATUSES: ContentStatus[] = ['draft', 'published', 'archived', 'placeholder'];
const VALID_ACHIEVEMENT_CATEGORIES: AchievementItem['category'][] = [
  'Hackathon',
  'Academic',
  'Competition',
  'Technical',
  'Milestone',
];

function validateUploadMagicBytes(mimeType: string, buffer: Buffer): boolean {
  if (buffer.byteLength < 4) return false;
  if (mimeType === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.byteLength >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'application/pdf') {
    return buffer.byteLength >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (mimeType === 'image/svg+xml') {
    const head = buffer.subarray(0, 512).toString('utf8').trimStart().toLowerCase();
    return head.startsWith('<svg') || head.startsWith('<?xml');
  }
  return false;
}

function isSafeExternalUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    return Boolean(parsed.hostname && parsed.hostname.includes('.'));
  } catch {
    return false;
  }
}

function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  return isSafeExternalUrl(trimmed);
}

function getPersistenceMode(): 'prototype-local' | 'supabase' {
  const url = process.env.SUPABASE_URL?.trim() || process.env.VITE_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_ANON_KEY?.trim() || process.env.VITE_SUPABASE_ANON_KEY?.trim();
  return url && key ? 'supabase' : 'prototype-local';
}

function getBaseUrl(req: express.Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && configured !== 'MY_APP_URL') {
    return configured.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

async function startServer() {
  ensureStorageDirs();
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '8mb' }));

  // Serve uploaded assets safely with strict path confinement
  app.get('/uploads/:filename', (req, res) => {
    const rawName = path.basename(req.params.filename || '');
    if (!rawName || !/^[a-zA-Z0-9._-]+$/.test(rawName)) {
      res.status(400).json({ error: 'Invalid asset filename.' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Asset not found.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  });

  // Dynamic SEO endpoints (domain-agnostic)
  app.get('/robots.txt', (req, res) => {
    const baseUrl = getBaseUrl(req);
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = getBaseUrl(req);
    const db = readDatabase();
    const pub = getPublicPortfolio(db.portfolio);
    const staticRoutes = ['/', '/about', '/projects', '/android-lab', '/achievements', '/contact'];
    const projectRoutes = pub.projects.map((p) => `/projects/${encodeURIComponent(p.slug)}`);
    const appRoutes = pub.androidApps.map((a) => `/android-lab/${encodeURIComponent(a.slug)}`);
    const urls = [...staticRoutes, ...projectRoutes, ...appRoutes]
      .map(
        (route) =>
          `  <url>\n    <loc>${baseUrl}${route}</loc>\n    <changefreq>weekly</changefreq>\n  </url>`
      )
      .join('\n');

    res
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`
      );
  });

  // Public Portfolio API
  app.get('/api/portfolio', (_req, res) => {
    const db = readDatabase();
    res.json({
      portfolio: getPublicPortfolio(db.portfolio),
      persistenceMode: getPersistenceMode(),
    });
  });

  // Public Contact Form (Prototype Inquiry Capture)
  app.post('/api/contact', (req, res) => {
    const { name, email, subject, message } = req.body ?? {};
    if (!isSafeString(name, 120) || name.trim().length < 2) {
      res.status(400).json({ error: 'Please provide your name (at least 2 characters).' });
      return;
    }
    if (!isSafeString(email, 180) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (!isSafeString(message, 4000) || message.trim().length < 10) {
      res.status(400).json({ error: 'Please enter a message of at least 10 characters.' });
      return;
    }
    const cleanSubject = isSafeString(subject, 200) ? subject.trim() : 'Portfolio Inquiry';

    const db = readDatabase();
    const inquiry = {
      id: crypto.randomUUID(),
      name: name.trim(),
      email: email.trim(),
      subject: cleanSubject || 'Portfolio Inquiry',
      message: message.trim(),
      createdAt: new Date().toISOString(),
      prototypeCaptured: true,
    };
    db.inquiries.unshift(inquiry);
    db.inquiries = db.inquiries.slice(0, 100);
    writeDatabase(db);

    res.status(201).json({
      ok: true,
      prototypeMode: true,
      message:
        'Prototype Mode: Your inquiry was recorded in the local administrative inbox (email delivery is not connected).',
    });
  });

  // Admin Auth Routes
  app.get('/api/auth/status', (req, res) => {
    const authMode = getAuthMode();
    const token = extractBearerToken(req);
    const authenticated = Boolean(token && verifySessionToken(token));
    res.json({
      authMode,
      authenticated,
      persistenceMode: getPersistenceMode(),
    });
  });

  app.post('/api/auth/claim', (req, res) => {
    if (getAuthMode() !== 'unclaimed') {
      res.status(409).json({ error: 'Administrator credentials are already configured.' });
      return;
    }
    const { passcode } = req.body ?? {};
    if (!isSafeString(passcode, 128) || passcode.trim().length < 8) {
      res.status(400).json({ error: 'Choose an administrator passcode of at least 8 characters.' });
      return;
    }
    const db = readDatabase();
    if (db.adminCredentialHash) {
      res.status(409).json({ error: 'Administrator credentials are already claimed.' });
      return;
    }
    db.adminCredentialHash = hashPasscode(passcode.trim());
    writeDatabase(db);
    const token = issueSessionToken();
    res.status(201).json({ token, authMode: 'claimed' });
  });

  app.post('/api/auth/login', (req, res) => {
    const { passcode } = req.body ?? {};
    if (!isSafeString(passcode, 128) || passcode.length === 0) {
      res.status(400).json({ error: 'Passcode is required.' });
      return;
    }
    const envPass = getEnvAdminPasscode();
    if (envPass) {
      if (!verifyEnvPasscode(passcode, envPass)) {
        res.status(401).json({ error: 'Incorrect administrator passcode.' });
        return;
      }
      res.json({ token: issueSessionToken(), authMode: 'env' });
      return;
    }

    const db = readDatabase();
    if (!db.adminCredentialHash) {
      res.status(409).json({ error: 'Administrator passcode not yet claimed. Complete initial setup first.' });
      return;
    }
    if (!verifyScryptPasscode(passcode, db.adminCredentialHash)) {
      res.status(401).json({ error: 'Incorrect administrator passcode.' });
      return;
    }
    res.json({ token: issueSessionToken(), authMode: 'claimed' });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) revokeSessionToken(token);
    res.json({ ok: true });
  });

  // Protected Admin Portfolio Routes
  app.get('/api/admin/portfolio', requireAdmin, (_req, res) => {
    const db = readDatabase();
    res.json({
      ...db.portfolio,
      inquiries: db.inquiries,
      persistenceMode: getPersistenceMode(),
    });
  });

  app.put('/api/admin/portfolio/:section', requireAdmin, (req, res) => {
    const section = req.params.section as keyof PortfolioState;
    if (!VALID_SECTIONS.includes(section)) {
      res.status(400).json({ error: 'Invalid portfolio section.' });
      return;
    }
    const payload = req.body;
    if (payload === undefined || payload === null || typeof payload !== 'object') {
      res.status(400).json({ error: 'Invalid section payload.' });
      return;
    }

    let sanitizedPayload: unknown = payload;

    if (section === 'projects') {
      if (!Array.isArray(payload)) {
        res.status(400).json({ error: 'Projects payload must be a list.' });
        return;
      }

      const seenSlugs = new Set<string>();
      const cleanedProjects: ProjectItem[] = [];
      let featuredCount = 0;

      for (let i = 0; i < payload.length; i += 1) {
        const item = payload[i] as Record<string, unknown> | null;
        if (!item || typeof item !== 'object') {
          res.status(400).json({ error: 'Each project entry must be an object.' });
          return;
        }

        const title = typeof item.title === 'string' ? item.title.trim() : '';
        const slugRaw = typeof item.slug === 'string' ? item.slug.trim() : '';
        const slug = slugRaw
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/(^-|-$)/g, '');
        const id =
          typeof item.id === 'string' && item.id.trim()
            ? item.id.trim().slice(0, 100)
            : `proj-${Date.now()}-${i}`;
        const shortDescription =
          typeof item.shortDescription === 'string' ? item.shortDescription.trim() : '';
        const detailedDescription =
          typeof item.detailedDescription === 'string' ? item.detailedDescription.trim() : '';
        const coverImageUrl =
          typeof item.coverImageUrl === 'string' ? item.coverImageUrl.trim() : '';
        const githubUrl = typeof item.githubUrl === 'string' ? item.githubUrl.trim() : '';
        const liveDemoUrl = typeof item.liveDemoUrl === 'string' ? item.liveDemoUrl.trim() : '';
        const category = item.category as ProjectCategory;
        const status = item.status as ContentStatus;
        const featured = Boolean(item.featured);
        const isPlaceholder = Boolean(item.isPlaceholder);

        if (!title || title.length > 160) {
          res.status(400).json({ error: 'Each project title must be between 1 and 160 characters.' });
          return;
        }
        if (!slug || slug.length > 140) {
          res.status(400).json({ error: `Project "${title}" requires a valid URL slug.` });
          return;
        }
        if (seenSlugs.has(slug)) {
          res.status(400).json({ error: `Duplicate project URL slug "${slug}". Each project slug must be unique.` });
          return;
        }
        seenSlugs.add(slug);

        if (!VALID_PROJECT_CATEGORIES.includes(category)) {
          res.status(400).json({ error: `Project "${title}" has an invalid category.` });
          return;
        }
        if (!VALID_CONTENT_STATUSES.includes(status)) {
          res.status(400).json({ error: `Project "${title}" has an invalid publication status.` });
          return;
        }
        if (shortDescription.length > 600) {
          res.status(400).json({ error: `Short description for "${title}" must be 600 characters or fewer.` });
          return;
        }
        if (detailedDescription.length > 12000) {
          res.status(400).json({ error: `Detailed description for "${title}" exceeds 12,000 characters.` });
          return;
        }
        if (coverImageUrl.length > 1000 || !isSafeMediaUrl(coverImageUrl)) {
          res.status(400).json({ error: `Cover image URL for "${title}" is invalid.` });
          return;
        }
        if (githubUrl.length > 500 || (githubUrl && !isSafeExternalUrl(githubUrl))) {
          res.status(400).json({
            error: `GitHub Repository URL for "${title}" must be a valid http:// or https:// URL.`,
          });
          return;
        }
        if (liveDemoUrl.length > 500 || (liveDemoUrl && !isSafeExternalUrl(liveDemoUrl))) {
          res.status(400).json({
            error: `Live Demo URL for "${title}" must be a valid http:// or https:// URL.`,
          });
          return;
        }

        if (featured && category === 'Android Development') {
          res.status(400).json({
            error: `Project "${title}" belongs to Android Development (Android Lab) and cannot be featured on the Projects page.`,
          });
          return;
        }
        if (featured && (status === 'draft' || status === 'archived')) {
          res.status(400).json({
            error: `Project "${title}" must be published before it can be featured in Featured Entries.`,
          });
          return;
        }

        if (featured) {
          featuredCount += 1;
        }

        const screenshots = Array.isArray(item.screenshots)
          ? item.screenshots
              .filter((s): s is string => typeof s === 'string' && s.trim().length <= 1000 && isSafeMediaUrl(s))
              .map((s) => s.trim())
          : [];
        const techStack = Array.isArray(item.techStack)
          ? item.techStack
              .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
              .map((t) => t.trim().slice(0, 60))
          : [];
        const keyFeatures = Array.isArray(item.keyFeatures)
          ? item.keyFeatures
              .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
              .map((f) => f.trim().slice(0, 500))
          : [];
        const developmentChallenges = Array.isArray(item.developmentChallenges)
          ? item.developmentChallenges
              .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
              .map((c) => c.trim().slice(0, 500))
          : [];

        const nowIso = new Date().toISOString();
        cleanedProjects.push({
          id,
          slug,
          title,
          shortDescription,
          detailedDescription,
          coverImageUrl,
          screenshots,
          techStack,
          category,
          keyFeatures,
          developmentChallenges,
          githubUrl,
          liveDemoUrl,
          status,
          featured,
          isPlaceholder,
          createdAt: typeof item.createdAt === 'string' && item.createdAt ? item.createdAt : nowIso,
          updatedAt: typeof item.updatedAt === 'string' && item.updatedAt ? item.updatedAt : nowIso,
        });
      }

      if (featuredCount > 2) {
        res.status(400).json({
          error: 'A maximum of 2 projects can be featured at any given time. Deselect one before featuring another.',
        });
        return;
      }

      sanitizedPayload = cleanedProjects;
    }

    if (section === 'androidApps') {
      if (!Array.isArray(payload)) {
        res.status(400).json({ error: 'Android applications payload must be a list.' });
        return;
      }

      const seenSlugs = new Set<string>();
      const cleanedApps: AndroidAppItem[] = [];

      for (let i = 0; i < payload.length; i += 1) {
        const item = payload[i] as Record<string, unknown> | null;
        if (!item || typeof item !== 'object') {
          res.status(400).json({ error: 'Each Android application entry must be an object.' });
          return;
        }

        const name = typeof item.name === 'string' ? item.name.trim() : '';
        const slugRaw = typeof item.slug === 'string' ? item.slug.trim() : '';
        const slug = slugRaw
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/(^-|-$)/g, '');
        const id =
          typeof item.id === 'string' && item.id.trim()
            ? item.id.trim().slice(0, 100)
            : `android-${Date.now()}-${i}`;
        const iconUrl = typeof item.iconUrl === 'string' ? item.iconUrl.trim() : '';
        const shortIntroduction =
          typeof item.shortIntroduction === 'string' ? item.shortIntroduction.trim() : '';
        const detailedDescription =
          typeof item.detailedDescription === 'string' ? item.detailedDescription.trim() : '';
        const architectureInfo =
          typeof item.architectureInfo === 'string' ? item.architectureInfo.trim() : '';
        const aiCapabilities =
          typeof item.aiCapabilities === 'string' ? item.aiCapabilities.trim() : '';
        const developmentStory =
          typeof item.developmentStory === 'string' ? item.developmentStory.trim() : '';
        const githubUrl = typeof item.githubUrl === 'string' ? item.githubUrl.trim() : '';
        const apkDownloadUrl =
          typeof item.apkDownloadUrl === 'string' ? item.apkDownloadUrl.trim() : '';
        const demoVideoUrl =
          typeof item.demoVideoUrl === 'string' ? item.demoVideoUrl.trim() : '';
        const status = item.status as ContentStatus;
        const isPlaceholder = Boolean(item.isPlaceholder);

        if (!name || name.length > 160) {
          res.status(400).json({ error: 'Each Android application name must be between 1 and 160 characters.' });
          return;
        }
        if (!slug || slug.length > 140) {
          res.status(400).json({ error: `Android application "${name}" requires a valid URL slug.` });
          return;
        }
        if (seenSlugs.has(slug)) {
          res.status(400).json({ error: `Duplicate Android application URL slug "${slug}".` });
          return;
        }
        seenSlugs.add(slug);

        if (!VALID_CONTENT_STATUSES.includes(status)) {
          res.status(400).json({ error: `Android application "${name}" has an invalid publication status.` });
          return;
        }
        if (shortIntroduction.length > 600) {
          res.status(400).json({ error: `Short introduction for "${name}" must be 600 characters or fewer.` });
          return;
        }
        if (detailedDescription.length > 12000) {
          res.status(400).json({ error: `Detailed description for "${name}" exceeds 12,000 characters.` });
          return;
        }
        if (architectureInfo.length > 2000 || aiCapabilities.length > 2000 || developmentStory.length > 8000) {
          res.status(400).json({ error: `Technical narrative fields for "${name}" exceed maximum length.` });
          return;
        }
        if (iconUrl.length > 1000 || !isSafeMediaUrl(iconUrl)) {
          res.status(400).json({ error: `Icon URL for "${name}" is invalid.` });
          return;
        }
        if (githubUrl.length > 500 || (githubUrl && !isSafeExternalUrl(githubUrl))) {
          res.status(400).json({
            error: `GitHub Repository URL for "${name}" must be a valid http:// or https:// URL.`,
          });
          return;
        }
        if (apkDownloadUrl.length > 1000 || (apkDownloadUrl && !isSafeMediaUrl(apkDownloadUrl))) {
          res.status(400).json({
            error: `APK Download URL for "${name}" must be a valid http(s):// URL or safe relative path.`,
          });
          return;
        }
        if (demoVideoUrl.length > 500 || (demoVideoUrl && !isSafeExternalUrl(demoVideoUrl))) {
          res.status(400).json({
            error: `Demo Video URL for "${name}" must be a valid http:// or https:// URL.`,
          });
          return;
        }

        const screenshots = Array.isArray(item.screenshots)
          ? item.screenshots
              .filter((s): s is string => typeof s === 'string' && s.trim().length <= 1000 && isSafeMediaUrl(s))
              .map((s) => s.trim())
          : [];
        const coreFeatures = Array.isArray(item.coreFeatures)
          ? item.coreFeatures
              .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
              .map((f) => f.trim().slice(0, 500))
          : [];
        const kotlinAndAndroidTech = Array.isArray(item.kotlinAndAndroidTech)
          ? item.kotlinAndAndroidTech
              .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
              .map((t) => t.trim().slice(0, 60))
          : [];

        const eligiblePublic = status === 'published' || status === 'placeholder';
        const featured = Boolean(item.featured) && eligiblePublic;
        const nowIso = new Date().toISOString();

        cleanedApps.push({
          id,
          slug,
          name,
          iconUrl,
          shortIntroduction,
          detailedDescription,
          screenshots,
          coreFeatures,
          kotlinAndAndroidTech,
          architectureInfo,
          aiCapabilities,
          developmentStory,
          githubUrl,
          apkDownloadUrl,
          demoVideoUrl,
          status,
          featured,
          isPlaceholder,
          createdAt: typeof item.createdAt === 'string' && item.createdAt ? item.createdAt : nowIso,
          updatedAt: typeof item.updatedAt === 'string' && item.updatedAt ? item.updatedAt : nowIso,
        });
      }

      sanitizedPayload = cleanedApps;
    }

    if (section === 'skills') {
      if (!Array.isArray(payload)) {
        res.status(400).json({ error: 'Technology stack payload must be a list.' });
        return;
      }
      const seen = new Set<string>();
      const cleanedSkills = [];
      for (let i = 0; i < payload.length; i += 1) {
        const item = payload[i] as Record<string, unknown> | null;
        if (!item || typeof item !== 'object') {
          res.status(400).json({ error: 'Each technology entry must be an object.' });
          return;
        }
        const name = typeof item.name === 'string' ? item.name.trim() : '';
        const group = typeof item.group === 'string' ? item.group.trim() : '';
        const iconKey = typeof item.iconKey === 'string' && item.iconKey.trim() ? item.iconKey.trim().slice(0, 40) : 'code';
        const levelLabel = typeof item.levelLabel === 'string' ? item.levelLabel.trim() : '';
        const description = typeof item.description === 'string' ? item.description.trim() : '';
        const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 80) : `sk-${Date.now()}-${i}`;
        if (!name || name.length > 80) {
          res.status(400).json({ error: 'Each technology name must be between 1 and 80 characters.' });
          return;
        }
        if (!group || group.length > 80) {
          res.status(400).json({ error: 'Each technology must belong to a valid category.' });
          return;
        }
        if (levelLabel.length > 50) {
          res.status(400).json({ error: `Knowledge level for "${name}" must be 50 characters or fewer.` });
          return;
        }
        if (description.length > 200) {
          res.status(400).json({ error: `Description for "${name}" must be 200 characters or fewer.` });
          return;
        }
        const dedupeKey = `${name.toLowerCase()}::${group.toLowerCase()}`;
        if (seen.has(dedupeKey)) {
          res.status(400).json({ error: `Duplicate technology "${name}" in category "${group}".` });
          return;
        }
        seen.add(dedupeKey);
        cleanedSkills.push({
          id,
          name,
          group,
          iconKey,
          levelLabel,
          description,
          orderIndex: typeof item.orderIndex === 'number' && Number.isFinite(item.orderIndex) ? item.orderIndex : i + 1,
          published: typeof item.published === 'boolean' ? item.published : true,
        });
      }
      sanitizedPayload = cleanedSkills;
    }

    if (section === 'learningInterests') {
      if (!Array.isArray(payload)) {
        res.status(400).json({ error: 'Learning interests payload must be a list.' });
        return;
      }
      const seenTitles = new Set<string>();
      const cleanedInterests = [];
      for (let i = 0; i < payload.length; i += 1) {
        const item = payload[i] as Record<string, unknown> | null;
        if (!item || typeof item !== 'object') {
          res.status(400).json({ error: 'Each learning interest must be an object.' });
          return;
        }
        const title = typeof item.title === 'string' ? item.title.trim() : '';
        const description = typeof item.description === 'string' ? item.description.trim() : '';
        const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 80) : `li-${Date.now()}-${i}`;
        if (!title || title.length > 120) {
          res.status(400).json({ error: 'Each learning topic title must be between 1 and 120 characters.' });
          return;
        }
        if (description.length > 260) {
          res.status(400).json({ error: `Description for "${title}" must be 260 characters or fewer.` });
          return;
        }
        const key = title.toLowerCase();
        if (seenTitles.has(key)) {
          res.status(400).json({ error: `Duplicate learning topic "${title}".` });
          return;
        }
        seenTitles.add(key);
        cleanedInterests.push({
          id,
          title,
          description,
          orderIndex: typeof item.orderIndex === 'number' && Number.isFinite(item.orderIndex) ? item.orderIndex : i + 1,
          published: typeof item.published === 'boolean' ? item.published : true,
        });
      }
      sanitizedPayload = cleanedInterests;
    }

    if (section === 'achievements') {
      if (!Array.isArray(payload)) {
        res.status(400).json({ error: 'Achievements payload must be a list.' });
        return;
      }
      const cleanedAchievements: AchievementItem[] = [];
      for (let i = 0; i < payload.length; i += 1) {
        const item = payload[i] as Record<string, unknown> | null;
        if (!item || typeof item !== 'object') {
          res.status(400).json({ error: 'Each achievement entry must be an object.' });
          return;
        }
        const id =
          typeof item.id === 'string' && item.id.trim()
            ? item.id.trim().slice(0, 100)
            : `ach-${Date.now()}-${i}`;
        const title = typeof item.title === 'string' ? item.title.trim() : '';
        const category = item.category as AchievementItem['category'];
        const dateLabel = typeof item.dateLabel === 'string' ? item.dateLabel.trim() : '';
        const issuerOrContext =
          typeof item.issuerOrContext === 'string' ? item.issuerOrContext.trim() : '';
        const description = typeof item.description === 'string' ? item.description.trim() : '';
        const externalUrl = typeof item.externalUrl === 'string' ? item.externalUrl.trim() : '';
        const mediaUrl = typeof item.mediaUrl === 'string' ? item.mediaUrl.trim() : '';
        const status = item.status as ContentStatus;

        if (!title || title.length > 180) {
          res.status(400).json({ error: 'Each achievement title must be between 1 and 180 characters.' });
          return;
        }
        if (!VALID_ACHIEVEMENT_CATEGORIES.includes(category)) {
          res.status(400).json({ error: `Achievement "${title}" has an invalid category.` });
          return;
        }
        if (!VALID_CONTENT_STATUSES.includes(status)) {
          res.status(400).json({ error: `Achievement "${title}" has an invalid status.` });
          return;
        }
        if (dateLabel.length > 80) {
          res.status(400).json({ error: `Date/year label for "${title}" must be 80 characters or fewer.` });
          return;
        }
        if (issuerOrContext.length > 240) {
          res.status(400).json({ error: `Organisation/event for "${title}" must be 240 characters or fewer.` });
          return;
        }
        if (description.length > 2000) {
          res.status(400).json({ error: `Description for "${title}" must be 2,000 characters or fewer.` });
          return;
        }
        if (externalUrl.length > 500 || (externalUrl && !isSafeExternalUrl(externalUrl))) {
          res.status(400).json({
            error: `External link for "${title}" must be a valid http:// or https:// URL.`,
          });
          return;
        }
        if (mediaUrl.length > 1000 || !isSafeMediaUrl(mediaUrl)) {
          res.status(400).json({ error: `Supporting file URL for "${title}" is invalid.` });
          return;
        }

        cleanedAchievements.push({
          id,
          title,
          category,
          dateLabel,
          issuerOrContext,
          description,
          externalUrl,
          mediaUrl,
          featured: typeof item.featured === 'boolean' ? item.featured : i === 0,
          isVerifiedInitial: Boolean(item.isVerifiedInitial),
          status,
          orderIndex:
            typeof item.orderIndex === 'number' && Number.isFinite(item.orderIndex)
              ? item.orderIndex
              : i + 1,
        });
      }
      sanitizedPayload = cleanedAchievements;
    }

    if (section === 'certifications') {
      if (!Array.isArray(payload)) {
        res.status(400).json({ error: 'Certifications payload must be a list.' });
        return;
      }
      const cleanedCertifications: CertificationItem[] = [];
      for (let i = 0; i < payload.length; i += 1) {
        const item = payload[i] as Record<string, unknown> | null;
        if (!item || typeof item !== 'object') {
          res.status(400).json({ error: 'Each certification entry must be an object.' });
          return;
        }
        const id =
          typeof item.id === 'string' && item.id.trim()
            ? item.id.trim().slice(0, 100)
            : `cert-${Date.now()}-${i}`;
        const name = typeof item.name === 'string' ? item.name.trim() : '';
        const issuingOrganization =
          typeof item.issuingOrganization === 'string' ? item.issuingOrganization.trim() : '';
        const issueDate = typeof item.issueDate === 'string' ? item.issueDate.trim() : '';
        const credentialId = typeof item.credentialId === 'string' ? item.credentialId.trim() : '';
        const verificationUrl =
          typeof item.verificationUrl === 'string' ? item.verificationUrl.trim() : '';
        const certificateImageUrl =
          typeof item.certificateImageUrl === 'string' ? item.certificateImageUrl.trim() : '';
        const status = item.status as ContentStatus;

        if (!name || name.length > 200) {
          res.status(400).json({ error: 'Each certification title must be between 1 and 200 characters.' });
          return;
        }
        if (!issuingOrganization || issuingOrganization.length > 160) {
          res.status(400).json({
            error: `Issuing organisation for "${name}" must be between 1 and 160 characters.`,
          });
          return;
        }
        if (!VALID_CONTENT_STATUSES.includes(status)) {
          res.status(400).json({ error: `Certification "${name}" has an invalid publication status.` });
          return;
        }
        if (issueDate.length > 80) {
          res.status(400).json({ error: `Issue date for "${name}" must be 80 characters or fewer.` });
          return;
        }
        if (credentialId.length > 140) {
          res.status(400).json({ error: `Credential ID for "${name}" must be 140 characters or fewer.` });
          return;
        }
        if (verificationUrl.length > 1000 || (verificationUrl && !isSafeExternalUrl(verificationUrl))) {
          res.status(400).json({
            error: `Verification URL for "${name}" must be a valid http:// or https:// URL.`,
          });
          return;
        }
        if (certificateImageUrl.length > 1000 || !isSafeMediaUrl(certificateImageUrl)) {
          res.status(400).json({ error: `Certificate media URL for "${name}" is invalid.` });
          return;
        }

        cleanedCertifications.push({
          id,
          name,
          issuingOrganization,
          issueDate,
          credentialId,
          verificationUrl,
          certificateImageUrl,
          featured: typeof item.featured === 'boolean' ? item.featured : true,
          orderIndex:
            typeof item.orderIndex === 'number' && Number.isFinite(item.orderIndex)
              ? item.orderIndex
              : i + 1,
          status,
        });
      }
      sanitizedPayload = cleanedCertifications;
    }

    const db = readDatabase();
    const nextPortfolio: PortfolioState = {
      ...db.portfolio,
      [section]: sanitizedPayload,
    };
    db.portfolio = nextPortfolio;
    writeDatabase(db);
    res.json({
      ok: true,
      section,
      data: db.portfolio[section],
      publicPortfolio: getPublicPortfolio(db.portfolio),
    });
  });

  app.delete('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    const db = readDatabase();
    db.inquiries = db.inquiries.filter((inq) => inq.id !== id);
    writeDatabase(db);
    res.json({ ok: true });
  });

  // Admin Asset Upload Route (Data URL -> Safe Local Image or PDF Upload File)
  app.post('/api/admin/upload', requireAdmin, (req, res) => {
    const { dataUrl } = req.body ?? {};
    if (!isSafeString(dataUrl, 7_500_000)) {
      res.status(400).json({ error: 'Invalid or oversized file payload (max 5MB).' });
      return;
    }
    const match = /^data:(image\/[a-zA-Z0-9.+-]+|application\/pdf);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only PNG, JPEG, WebP, SVG images, or PDF documents are supported.' });
      return;
    }
    const mimeType = match[1].toLowerCase();
    const ext = ALLOWED_MIME_EXT[mimeType];
    if (!ext) {
      res.status(400).json({ error: 'Unsupported file format. Use PNG, JPEG, WebP, SVG, or PDF.' });
      return;
    }
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.byteLength > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'Uploaded file exceeds 5MB limit.' });
      return;
    }
    if (!validateUploadMagicBytes(mimeType, buffer)) {
      res.status(400).json({ error: 'Uploaded file contents do not match its declared file type.' });
      return;
    }
    ensureStorageDirs();
    const filename = `asset_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({ url: `/uploads/${filename}` });
  });

  // Vite Dev Middleware or Production Static Fallback
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
