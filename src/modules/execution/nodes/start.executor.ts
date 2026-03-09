import { WorkflowNodeData } from '../../workflows/entities/workflow.entity';
import { ExecutionContext, ExecutorServices, NodeExecutionResult } from '../types';

export async function startExecutor(
  node: WorkflowNodeData,
  _context: ExecutionContext,
  services: ExecutorServices,
): Promise<NodeExecutionResult> {
  const start = Date.now();
  const output =
    services.initialVariables && Object.keys(services.initialVariables).length > 0
      ? services.initialVariables
      : { started: true };
  return {
    nodeId: node.id,
    success: true,
    output,
    executionTimeMs: Date.now() - start,
  };
}
