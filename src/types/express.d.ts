
declare global {
  namespace Express {
    interface Request {
      userId?: number; // Tells TypeScript that ALL Request objects can have a userId
    }
  }
}

export {}; // Crucial: makes this file a module so TypeScript processes the declaration globally
