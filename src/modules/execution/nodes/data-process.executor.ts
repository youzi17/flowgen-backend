import { WorkflowNodeData } from '../../workflows/entities/workflow.entity';
import { resolveTemplate } from '../engine/parameter-resolver';
import { ExecutionContext, ExecutorServices, NodeExecutionResult } from '../types';

type DataProcessType =
  | 'text_transform'
  | 'data_map'
  | 'array_operation'
  | 'number_transform';

export async function dataProcessExecutor(
  node: WorkflowNodeData,
  context: ExecutionContext,
  _services: ExecutorServices,
): Promise<NodeExecutionResult> {
  const start = Date.now();
  const data = node.data as {
    type?: DataProcessType;
    text?: string;
    operation?: string;
    mapping?: Record<string, string>;
    source?: Record<string, unknown>;
    array?: unknown[];
    number?: number;
    value?: number;
  };

  let output: unknown = null;
  switch (data.type) {
    case 'text_transform': {
      const text = resolveTemplate(data.text ?? '', context);
      switch (data.operation) {
        case 'uppercase':
          output = text.toUpperCase();
          break;
        case 'lowercase':
          output = text.toLowerCase();
          break;
        case 'trim':
          output = text.trim();
          break;
        default:
          output = text;
      }
      break;
    }
    case 'data_map': {
      const source = data.source ?? {};
      const mapping = data.mapping ?? {};
      const mapped: Record<string, unknown> = {};
      for (const [key, path] of Object.entries(mapping)) {
        mapped[key] =
          typeof path === 'string' && path.startsWith('{{')
            ? resolveTemplate(path, context)
            : (source as Record<string, unknown>)[path];
      }
      output = mapped;
      break;
    }
    case 'array_operation': {
      const arr = data.array ?? [];
      switch (data.operation) {
        case 'length':
          output = arr.length;
          break;
        case 'unique':
          output = Array.from(new Set(arr));
          break;
        case 'join':
          output = arr.join(',');
          break;
        default:
          output = arr;
      }
      break;
    }
    case 'number_transform': {
      const base = data.number ?? 0;
      const value = data.value ?? 0;
      switch (data.operation) {
        case 'add':
          output = base + value;
          break;
        case 'subtract':
          output = base - value;
          break;
        case 'multiply':
          output = base * value;
          break;
        case 'divide':
          output = value === 0 ? null : base / value;
          break;
        default:
          output = base;
      }
      break;
    }
    default:
      output = node.data;
  }

  return {
    nodeId: node.id,
    success: true,
    output,
    executionTimeMs: Date.now() - start,
  };
}
