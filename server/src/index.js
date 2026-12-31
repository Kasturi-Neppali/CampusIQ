import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { connectDB } from './config/db.js';
import { protect } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/error.js';
import { ensureDepartments } from './seed/departments.js';
import { Attendance } from './models/index.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import departmentRoutes from './routes/departments.js';
import courseRoutes from './routes/courses.js';
import attendanceRoutes from './routes/attendance.js';
import assignmentRoutes from './routes/assignments.js';
import examRoutes from './routes/exams.js';
import announcementRoutes from './routes/announcements.js';
import dashboardRoutes from './routes/dashboard.js';
import aiRoutes from './routes/ai.js';

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing. Copy server/.env.example to server/.env and set it.');
  process.exit(1);
}
const isProd = process.env.NODE_ENV === 'production';
if (isProd && !process.env.MONGODB_URI) {
  console.error('MONGODB_URI is missing. In production the app needs a real database (e.g. MongoDB Atlas); the in-memory one would lose all data.');
  process.exit(1);
}

const app = express();
// Behind a hosting proxy (Render, Railway…) so rate limits see the real client IP.
if (isProd) app.set('trust proxy', 1);
app.use(helmet());
const allowedOrigins = [
  process.env.CLIENT_URL,
  isProd ? process.env.RENDER_EXTERNAL_URL : null,
  isProd ? null : 'http://localhost:5173',
].filter(Boolean);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Origin not allowed by CORS'));
    }
  },
}));
app.use(express.json({ limit: '1mb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan(isProd ? 'tiny' : 'dev'));

app.get('/api/health', (_req, res) => res.json({ status: 'ok', name: 'SmartCampus AI' }));
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60_000, limit: 30, message: { message: 'Too many login attempts. Try again later.' } }));
app.use('/api/auth/register', rateLimit({ windowMs: 60 * 60_000, limit: 20, message: { message: 'Too many sign-ups from this network. Try again later.' } }));
app.use('/api/auth', authRoutes);
app.use('/api/users', protect, userRoutes);
app.use('/api/departments', protect, departmentRoutes);
app.use('/api/courses', protect, courseRoutes);
app.use('/api/attendance', protect, attendanceRoutes);
app.use('/api/assignments', protect, assignmentRoutes);
app.use('/api/exams', protect, examRoutes);
app.use('/api/announcements', protect, announcementRoutes);
app.use('/api/dashboard', protect, dashboardRoutes);
app.use('/api/ai', protect, aiRoutes);
app.use('/api', notFound);

// In production the built React app (client/dist) is served by this same server,
// so the whole site runs from one address. Unknown paths go to index.html for React Router.
const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url));
if (isProd && existsSync(clientDist)) {
  app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(`${clientDist}/index.html`));
}
app.use(notFound);
app.use(errorHandler);

await connectDB();
// Attendance moved from per-course to per-department registers: drop the old index
await Attendance.syncIndexes();
// Only the department list is created automatically. Sample data is never added
// unless someone runs `npm run seed` on purpose.
await ensureDepartments();

const port = Number(process.env.PORT) || 5000;
app.listen(port, () => console.log(`SmartCampus AI API on http://localhost:${port}`));
