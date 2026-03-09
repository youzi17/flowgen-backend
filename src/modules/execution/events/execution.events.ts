/**
 * 工作流执行事件定义
 * 由 WorkflowExecutor 发射，ExecutionController SSE 端点监听并推送给前端
 */
import { NodeExecutionResult } from '../types';

// ─── 事件名称常量 ───────────────────────────────────
export const EXECUTION_STARTED = 'execution.started';
export const NODE_START = 'execution.node.start';
export const NODE_COMPLETE = 'execution.node.complete';
export const EXECUTION_COMPLETED = 'execution.completed';
export const EXECUTION_FAILED = 'execution.failed';

// ─── 事件类 ─────────────────────────────────────────

export class ExecutionStartedEvent {
  constructor(
    public readonly logId: string,
    public readonly workflowId: string,
  ) {}
}

export class NodeStartEvent {
  constructor(
    public readonly logId: string,
    public readonly nodeId: string,
    public readonly nodeType: string,
  ) {}
}

export class NodeCompleteEvent {
  constructor(
    public readonly logId: string,
    public readonly nodeId: string,
    public readonly result: NodeExecutionResult,
  ) {}
}

export class ExecutionCompletedEvent {
  constructor(
    public readonly logId: string,
    public readonly finalOutput: Record<string, unknown> | null,
    public readonly executionTimeMs: number,
  ) {}
}

export class ExecutionFailedEvent {
  constructor(
    public readonly logId: string,
    public readonly errorMessage: string,
  ) {}
}

// ─── SSE 推送给前端的统一结构 ────────────────────────

export type ExecutionSseType =
  | 'execution.started'
  | 'node.start'
  | 'node.complete'
  | 'execution.completed'
  | 'execution.failed';

export interface ExecutionSsePayload {
  type: ExecutionSseType;
  logId: string;
  nodeId?: string;
  nodeType?: string;
  result?: NodeExecutionResult;
  finalOutput?: Record<string, unknown> | null;
  executionTimeMs?: number;
  errorMessage?: string;
}
