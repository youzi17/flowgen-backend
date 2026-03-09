import { WorkflowNodeData } from '../../workflows/entities/workflow.entity';
import { resolveTemplate } from '../engine/parameter-resolver';
import { ExecutionContext, ExecutorServices, NodeExecutionResult } from '../types';

type ConditionOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'not_contains'
  | 'greater_than'
  | 'less_than';

export async function conditionExecutor(
  node: WorkflowNodeData,
  context: ExecutionContext,
  _services: ExecutorServices,
): Promise<NodeExecutionResult> {
  const start = Date.now();
  const data = node.data as {
    left?: unknown;
    right?: unknown;
    operator?: ConditionOperator;
  };

  const left = typeof data.left === 'string' ? resolveTemplate(data.left, context) : data.left;
  const right = typeof data.right === 'string' ? resolveTemplate(data.right, context) : data.right;
  const operator = data.operator ?? 'equals';

  let result = false;
  switch (operator) {
    case 'equals':
      result = left === right;
      break;
    case 'not_equals':
      result = left !== right;
      break;
    case 'contains':
      result = String(left ?? '').includes(String(right ?? ''));
      break;
    case 'not_contains':
      result = !String(left ?? '').includes(String(right ?? ''));
      break;
    case 'greater_than':
      result = Number(left) > Number(right);
      break;
    case 'less_than':
      result = Number(left) < Number(right);
      break;
    default:
      result = false;
  }

  return {
    nodeId: node.id,
    success: true,
    output: { result, outputPort: result ? 'true' : 'false' },
    executionTimeMs: Date.now() - start,
  };
}
