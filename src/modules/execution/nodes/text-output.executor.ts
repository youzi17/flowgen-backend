import { WorkflowNodeData } from '../../workflows/entities/workflow.entity';
import { resolveTemplate } from '../engine/parameter-resolver';
import { ExecutionContext, ExecutorServices, NodeExecutionResult } from '../types';

export async function textOutputExecutor(
  node: WorkflowNodeData,
  context: ExecutionContext,
  _services: ExecutorServices,
): Promise<NodeExecutionResult> {
  const start = Date.now();
  const data = node.data as { text?: string; template?: string };
  const template = data.text ?? data.template ?? '';
  const output = resolveTemplate(template, context);

  return {
    nodeId: node.id,
    success: true,
    output: { text: output },
    executionTimeMs: Date.now() - start,
  };
}
