import type { AiService } from '../ai/ai.service';
import { WorkflowNodeData } from '../workflows/entities/workflow.entity';

export interface NodeExecutionResult {
  nodeId: string;
  success: boolean;
  output: unknown;
  error?: string;
  executionTimeMs: number;
}

export type ExecutionContext = Record<string, NodeExecutionResult>;

export interface ExecutorServices {
  aiService: AiService;
  initialVariables?: Record<string, unknown>;
}

export type NodeExecutorFn = (
  node: WorkflowNodeData,
  context: ExecutionContext,
  services: ExecutorServices,
) => Promise<NodeExecutionResult>;
