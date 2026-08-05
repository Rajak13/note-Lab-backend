import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import experimentRoutes from './routes/experiments.js';
import authRoutes from './routes/auth.js';
import chatRoutes from './routes/chat.js';
import aiRoutes from './routes/ai.js';
import { requireAuth } from './middleware/auth.js';

import { securityHeaders } from './middleware/security.js';
import { authRateLimiter } from './middleware/rateLimiter.js';

const app = express();
const port = process.env.PORT || process.env.port || 3000;
const clientUrl = process.env.CLIENT_URL || 'http://localhost:5175';

// Apply Global Security Headers (CSP, X-Frame-Options, X-Content-Type-Options, Permissions-Policy, HSTS)
app.use(securityHeaders);

// Parse JSON request bodies
app.use(express.json());

// Cookie parser
app.use(cookieParser());

app.use(cors({
    origin: clientUrl,
    credentials: true,
}));

// Health checkpoint
app.get('/health', (req: express.Request, res: express.Response) => {
    res.json({ status: 'ok' });
});

import ttsRoutes from './routes/tts.js';

// Auth routes with rate limiting for brute-force protection
app.use('/auth', authRateLimiter(10, 15 * 60 * 1000), authRoutes);
app.use('/api/experiments', experimentRoutes);
app.use('/api/chat', requireAuth, chatRoutes);
app.use('/api/ai', requireAuth, aiRoutes);
app.use('/api/tts', ttsRoutes);


// Global error handling middleware
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction)=> {
    console.log(err.stack);
    res.status(500).json({error: 'Internal Server Error'});
})

// Start the server
app.listen(port, ()=> {
    console.log(`Server is running at http://localhost:${port}`);
});