import { z } from 'zod';

// Define allowed status values as enum
const statusEnum = z.enum(['planned', 'in-progress', 'completed']);

// Schema for creating a new experiment
export const createExperimentSchema = z.object({
    title: z.string().min(1).max(255),
    hypothesis: z.string().optional(),
    materials: z.string().optional(),
    protocol: z.string().optional(),
    observations: z.string().optional(),
    results: z.string().optional(),
    status: statusEnum.optional().default('planned'),
    // Phase 2 — block editor content stored as JSON string
    blocks: z.string().optional(),
    // Phase 3 — canvas diagram stored as JSON string
    canvasJson: z.string().optional(),
    // Subject label (e.g. "Organic Chemistry II")
    subject: z.string().max(255).optional(),
})

// Schema for updating an existing experiment (all fields optional)
export const updateExperimentSchema = z.object({
    title: z.string().min(1).max(255).optional(),
    hypothesis: z.string().optional(),
    materials: z.string().optional(),
    protocol: z.string().optional(),
    observations: z.string().optional(),
    results: z.string().optional(),
    status: statusEnum.optional(),
    // Phase 2 — block editor content stored as JSON string
    blocks: z.string().optional(),
    // Phase 3 — canvas diagram stored as JSON string
    canvasJson: z.string().optional(),
    // Subject label
    subject: z.string().max(255).optional(),
})

// Infer Typescript types from the schemas
export type CreateExperiment = z.infer<typeof createExperimentSchema>;
export type UpdateExperiment = z.infer<typeof updateExperimentSchema>;
