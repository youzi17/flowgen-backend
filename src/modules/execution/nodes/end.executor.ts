import { WorkflowNodeData } from '../../workflows/entities/workflow.entity';
import { ExecutionContext, ExecutorServices, NodeExecutionResult } from '../types';

export async function endExecutor(
  node: WorkflowNodeData,
  context: ExecutionContext,
  _services: ExecutorServices,
): Promise<NodeExecutionResult> {
  const start = Date.now();
  const outputs: Record<string, unknown> = {};
  for (const [nodeId, result] of Object.entries(context)) {
    outputs[nodeId] = result.output;
  }
  return {
    nodeId: node.id,
    success: true,
    output: outputs,
    executionTimeMs: Date.now() - start,
  };
}
