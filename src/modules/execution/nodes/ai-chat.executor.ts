import { WorkflowNodeData } from '../../workflows/entities/workflow.entity';
import { resolveTemplate } from '../engine/parameter-resolver';
import { ExecutionContext, ExecutorServices, NodeExecutionResult } from '../types';

export async function aiChatExecutor(
  node: WorkflowNodeData,
  context: ExecutionContext,
  services: ExecutorServices,
): Promise<NodeExecutionResult> {
  const start = Date.now();
  try {
    const data = node.data as {
      prompt?: string;
      model?: string;
      temperature?: number;
      maxTokens?: number;
    };
    const prompt = resolveTemplate(data.prompt ?? '', context);
    const result = await services.aiService.call({
      model: data.model ?? 'qwen-turbo',
      prompt,
      temperature: data.temperature ?? 0.7,
      maxTokens: data.maxTokens ?? 1000,
    });
    return {
      nodeId: node.id,
      success: true,
      output: result,
      executionTimeMs: Date.now() - start,
    };
  } catch (error) {
    return {
      nodeId: node.id,
      success: false,
      output: null,
      error: error instanceof Error ? error.message : 'AI 调用失败',
      executionTimeMs: Date.now() - start,
    };
  }
}
