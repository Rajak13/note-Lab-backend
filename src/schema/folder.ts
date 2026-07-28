import { z } from 'zod';

export const createFolderSchema = z.object({
  name: z.string().min(1).max(255),
  color: z.string().optional().default('#C94A3C'),
  parentId: z.string().nullable().optional(), // null = Top-Level Folder, string = Subfolder
  starred: z.boolean().optional().default(false),
});

export const updateFolderSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  color: z.string().optional(),
  parentId: z.string().nullable().optional(),
  starred: z.boolean().optional(),
});

export type CreateFolder = z.infer<typeof createFolderSchema>;
export type UpdateFolder = z.infer<typeof updateFolderSchema>;
