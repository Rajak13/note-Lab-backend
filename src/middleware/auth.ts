import { Request, Response, NextFunction, RequestHandler } from "express";
import jwt from 'jsonwebtoken';

const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET || 'fallback-notelab-secret-key-2026';

export const requireAuth: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
    const token = req.cookies.accessToken;

    if (!token) {
        res.status(401).json({ error: 'Unauthorized: No Token Provided' });
        return;
    }

    try {
        const decoded = jwt.verify(token, ACCESS_TOKEN_SECRET) as unknown as { sub: string | number };
        req.userId = Number(decoded.sub);
        next();
    } catch (error) {
        res.status(401).json({ error: 'Unauthorized: Invalid token' });
        return;
    }
};