import {z} from "zod";
import 'dotenv/config';

const REFRESH_TOKEN_EXPIRY_DAYS = 7
const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET!;
// Zod schema for registration with strict password validation
export const registerSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      "Password must contain at least one uppercase letter, one lowercase letter, and one number"
    ),
});

// Zod schema for login
export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

// function generateRefreshToken(): string{
//     return crypto.randomBytes(64).toString("hex");
// };

// function generateFamilyId(): string{
//     return crypto.randomUUID();
// }

// export type InsertUser = typeof users.$inferInsert;
// export type SelectUser = typeof users.$inferSelect;