import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const metricSchema = z.object({
  label: z.string(),
  value: z.string(),
  context: z.string().optional(),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    seoTitle: z.string().max(55).optional(),
    summary: z.string(),
    seoDescription: z.string().min(80).max(160).optional(),
    impact: z.string().optional(),
    byline: z.string().optional(),
    tier: z.enum(['flagship', 'lab']),
    featured: z.boolean().default(false),
    order: z.number().int().default(100),
    category: z.string().optional(),
    periodStart: z.string().regex(/^\d{4}(?:-(?:0[1-9]|1[0-2]))?$/),
    periodEnd: z
      .union([z.string().regex(/^\d{4}(?:-(?:0[1-9]|1[0-2]))?$/), z.literal('Present')])
      .optional(),
    publishedAt: z.coerce.date(),
    role: z.string().optional(),
    stack: z.array(z.string()).min(1),
    domains: z.array(z.string()).default([]),
    lenses: z.array(z.enum(['bi', 'risk', 'forecasting', 'ai'])).default([]),
    metrics: z.array(metricSchema).default([]),
    repoUrl: z.url({ protocol: /^https?$/ }).optional(),
    demoUrl: z.url({ protocol: /^https?$/ }).optional(),
    architectureSummary: z.string().optional(),
    agentEvalNotes: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

const writing = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/writing' }),
  schema: z.object({
    title: z.string(),
    seoTitle: z.string().max(55).optional(),
    description: z.string(),
    seoDescription: z.string().min(80).max(160).optional(),
    publishedAt: z.coerce.date(),
    updatedAt: z.coerce.date().optional(),
    draft: z.boolean().default(false),
    tags: z.array(z.string()).default([]),
    readingTime: z.string().optional(),
  }),
});

export const collections = {
  projects,
  writing,
};
