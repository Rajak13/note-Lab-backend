import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomBytes, randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { users, refreshTokens } from "../db/schema.js";
import { loginSchema, registerSchema } from "../schema/auth.js";
import { requireAuth } from "../middleware/auth.js";
import { seedDemoUser } from "../db/seedDemoUser.js";

const router = Router();

const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET || 'fallback-notelab-secret-key-2026';
const REFRESH_TOKEN_EXPIRY_DAYS = 7;

function generateRefreshToken(): string {
  return randomBytes(64).toString("hex");
}

function generateFamilyId(): string {
  return randomUUID();
}



router.post('/register', async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }

  const { fullName, email, password } = parsed.data;
  const hashedPassword = await bcrypt.hash(password, 10);

  try {
    const [user] = await db.insert(users)
      .values({ fullName, email, password: hashedPassword })
      .returning({ u_id: users.u_id, fullName: users.fullName, email: users.email, createdAt: users.createdAt });

    // Generate tokens
    const accessToken = jwt.sign({ sub: user.u_id }, ACCESS_TOKEN_SECRET, {
      algorithm: "HS256",
      expiresIn: "15m",
    });

    const refreshToken = generateRefreshToken();
    const familyId = generateFamilyId();
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    // Store refresh token in database
    await db.insert(refreshTokens).values({ token: refreshToken, userId: user.u_id, familyId, expiresAt });

    const isProduction = process.env.NODE_ENV === 'production';

    // Set cookies
    res.cookie('accessToken', accessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      maxAge: 15 * 60 * 1000, // 15 minutes
      path: '/'
    });

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      maxAge: REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000, // 7 days
      path: '/auth'
    });

    res.status(201).json({ user: { id: user.u_id, fullName: user.fullName, email: user.email } });
  } catch (error: any) {
    // Fix: Correct Postgres unique violation code is 23505
    if (error.code === "23505") {
      res.status(409).json({ error: "Email already registered" });
      return;
    }
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/login", async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }

  const { email, password } = parsed.data;

  // If attempting demo login and user doesn't exist yet, seed demo account
  if (email.toLowerCase() === 'demo@notelab.app') {
    await seedDemoUser();
  }

  let [user] = await db.select().from(users).where(eq(users.email, email));

  if (!user) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const matchPassword = await bcrypt.compare(password, user.password);

  if (!matchPassword) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const accessToken = jwt.sign({ sub: user.u_id }, ACCESS_TOKEN_SECRET, {
    algorithm: "HS256",
    expiresIn: "15m",
  });

  const refreshToken = generateRefreshToken();
  const familyId = generateFamilyId();
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

  await db.insert(refreshTokens).values({ token: refreshToken, userId: user.u_id, familyId, expiresAt });

  const isProduction = process.env.NODE_ENV === 'production';

  // Set cookies
  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: 15 * 60 * 1000, // 15 minutes
    path: '/'
  });

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000, // 7 days
    path: '/auth'
  });

  res.status(200).json({ user: { id: user.u_id, email: user.email } });
});

router.post("/refresh", async (req: Request, res: Response) => {
  const refreshToken = req.cookies.refreshToken;

  if (!refreshToken) {
    res.status(401).json({ error: "Refresh token required" });
    return;
  }

  // Look up the token in the database
  const [stored] = await db
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.token, refreshToken));

  if (!stored || stored.expiresAt < new Date()) {
    res.status(401).json({ error: "Invalid or expired refresh token" });
    return;
  }

  // Reuse detection: if token was already used, revoke entire family
  if (stored.usedAt) {
    await db.delete(refreshTokens).where(eq(refreshTokens.familyId, stored.familyId));
    // Clear the refresh token cookie
    res.clearCookie('refreshToken', { path: '/auth' });
    res.status(401).json({ error: "Token reuse detected. Session revoked." });
    return;
  }

  // Mark current token as used
  await db
    .update(refreshTokens)
    .set({ usedAt: new Date() })
    .where(eq(refreshTokens.id, stored.id));

  // Issue new token pair in the same family
  const newAccessToken = jwt.sign({ sub: stored.userId }, ACCESS_TOKEN_SECRET, {
    algorithm: "HS256",
    expiresIn: "15m",
  });

  const newRefreshToken = generateRefreshToken();
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

  await db.insert(refreshTokens).values({
    token: newRefreshToken,
    userId: stored.userId,
    familyId: stored.familyId,
    expiresAt,
  });

  const isProduction = process.env.NODE_ENV === 'production';

  // Set new cookies
  res.cookie('accessToken', newAccessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: 15 * 60 * 1000, // 15 minutes
    path: '/'
  });

  res.cookie('refreshToken', newRefreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000, // 7 days
    path: '/auth'
  });

  res.status(200).json({ message: "Token refreshed" });
});

router.post("/logout", async (req: Request, res: Response) => {
  const refreshToken = req.cookies.refreshToken;
  const isProduction = process.env.NODE_ENV === 'production';

  if (refreshToken) {
    // Find the token and delete all tokens in its family
    const [stored] = await db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.token, refreshToken));

    if (stored) {
      await db.delete(refreshTokens).where(eq(refreshTokens.familyId, stored.familyId));
    }
  }

  // Clear cookies
  res.clearCookie('accessToken', { path: '/', sameSite: isProduction ? 'none' : 'lax', secure: isProduction });
  res.clearCookie('refreshToken', { path: '/auth', sameSite: isProduction ? 'none' : 'lax', secure: isProduction });

  res.status(200).json({ message: "Logged out successfully" });
});

router.get("/me", requireAuth, async (req: Request, res: Response) => {
  const [user] = await db.select({
    id: users.u_id,
    fullName: users.fullName,
    email: users.email
  }).from(users).where(eq(users.u_id, req.userId!));

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json(user);
});

export default router;