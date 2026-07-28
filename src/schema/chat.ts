import {z} from "zod";

// Validate incoming chat requests
export const chatSchema = z.object({
    message: z.string().min(1).max(2000),
    conversationId: z.number().optional(),
})