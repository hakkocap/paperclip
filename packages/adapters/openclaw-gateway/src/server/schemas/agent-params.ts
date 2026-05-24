import { z } from "zod";

export const paperclipWorkspaceSchema = z.record(z.string(), z.unknown()).optional();

export const paperclipSchema = z.object({
  workspace: z.record(z.string(), z.unknown()).optional(),
  workspaces: z.array(z.record(z.string(), z.unknown())).optional(),
  workspaceRuntime: z.record(z.string(), z.unknown()).optional(),
  wake: z.record(z.string(), z.unknown()).optional(),
  // allow other fields but prefer known structured ones
}).partial();

export const agentParamsSchema = z.object({
  agentId: z.string().min(1).optional(),
  message: z.string().optional(),
  sessionKey: z.string().optional(),
  timeout: z.number().optional(),
  idempotencyKey: z.string().optional(),
  paperclip: paperclipSchema.optional(),
}).passthrough();

export type AgentParams = z.infer<typeof agentParamsSchema>;
