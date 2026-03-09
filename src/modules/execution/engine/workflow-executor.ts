import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { WorkflowEdgeData, WorkflowNodeData } from '../../workflows/entities/workflow.entity';
import { NODE_EXECUTORS } from './node-executor';
import { ExecutionContext, ExecutorServices, NodeExecutionResult } from '../types';
import {
  EXECUTION_STARTED,
  EXECUTION_COMPLETED,
  EXECUTION_FAILED,
  NODE_START,
  NODE_COMPLETE,
  ExecutionStartedEvent,
  ExecutionCompletedEvent,
  ExecutionFailedEvent,
  NodeStartEvent,
  NodeCompleteEvent,
} from '../events/execution.events';

export interface WorkflowExecutionResult {
  nodeResults: NodeExecutionResult[];
  finalOutput: Record<string, unknown> | null;
  executionTimeMs: number;
}

@Injectable()
export class WorkflowExecutor {
  private readonly logger = new Logger(WorkflowExecutor.name);

  constructor(private readonly eventEmitter: EventEmitter2) {}

  /**
   * 执行工作流（拓扑排序 + 条件分支路由）
   * @param logId 执行日志 ID，用于事件关联
   */
  async execute(
    nodes: WorkflowNodeData[],
    edges: WorkflowEdgeData[],
    services: ExecutorServices,
    logId: string,
  ): Promise<WorkflowExecutionResult> {
    const startTime = Date.now();
    this.eventEmitter.emit(EXECUTION_STARTED, new ExecutionStartedEvent(logId, ''));

    const order = this.topologicalSort(nodes, edges);
    const context: ExecutionContext = {};
    const results: NodeExecutionResult[] = [];

    const outgoing = new Map<string, WorkflowEdgeData[]>();
    for (const edge of edges) {
      const list = outgoing.get(edge.source) ?? [];
      list.push(edge);
      outgoing.set(edge.source, list);
    }

    const indegree = new Map<string, number>();
    for (const node of nodes) {
      indegree.set(node.id, 0);
    }
    for (const edge of edges) {
      indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1);
    }

    const active = new Map<string, boolean>();
    for (const node of nodes) {
      const incoming = indegree.get(node.id) ?? 0;
      if (incoming === 0 || node.type === 'start') {
        active.set(node.id, true);
      }
    }

    for (const node of order) {
      if (!active.get(node.id)) {
        continue;
      }
      const executor = NODE_EXECUTORS[node.type];
      if (!executor) {
        throw new BadRequestException(`未知节点类型: ${node.type}`);
      }

      // 节点开始
      this.eventEmitter.emit(NODE_START, new NodeStartEvent(logId, node.id, node.type));

      const result = await executor(node, context, services);
      context[node.id] = result;
      results.push(result);

      // 节点完成
      this.eventEmitter.emit(NODE_COMPLETE, new NodeCompleteEvent(logId, node.id, result));

      const edgesOut = outgoing.get(node.id) ?? [];
      if (node.type === 'condition') {
        const outputPort =
          typeof result.output === 'object' &&
          result.output !== null &&
          'outputPort' in result.output
            ? (result.output as { outputPort?: string }).outputPort
            : undefined;
        for (const edge of edgesOut) {
          if (outputPort && edge.sourceHandle && edge.sourceHandle !== outputPort) {
            continue;
          }
          if (!edge.sourceHandle && outputPort && outputPort !== 'true' && outputPort !== 'false') {
            continue;
          }
          active.set(edge.target, true);
        }
        continue;
      }

      for (const edge of edgesOut) {
        active.set(edge.target, true);
      }
    }

    const finalOutput = this.findFinalOutput(nodes, context);
    const executionTimeMs = Date.now() - startTime;

    // 执行完成
    this.eventEmitter.emit(
      EXECUTION_COMPLETED,
      new ExecutionCompletedEvent(logId, finalOutput, executionTimeMs),
    );

    return { nodeResults: results, finalOutput, executionTimeMs };
  }

  private topologicalSort(
    nodes: WorkflowNodeData[],
    edges: WorkflowEdgeData[],
  ): WorkflowNodeData[] {
    const nodeMap = new Map<string, WorkflowNodeData>(nodes.map((n) => [n.id, n]));
    const indegree = new Map<string, number>();
    const adjacency = new Map<string, string[]>();

    for (const node of nodes) {
      indegree.set(node.id, 0);
      adjacency.set(node.id, []);
    }
    for (const edge of edges) {
      adjacency.get(edge.source)?.push(edge.target);
      indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1);
    }

    const queue: string[] = [];
    for (const [id, degree] of indegree.entries()) {
      if (degree === 0) {
        queue.push(id);
      }
    }

    const order: WorkflowNodeData[] = [];
    while (queue.length > 0) {
      const id = queue.shift();
      if (!id) {
        break;
      }
      const node = nodeMap.get(id);
      if (node) {
        order.push(node);
      }
      for (const target of adjacency.get(id) ?? []) {
        indegree.set(target, (indegree.get(target) ?? 0) - 1);
        if (indegree.get(target) === 0) {
          queue.push(target);
        }
      }
    }

    if (order.length !== nodes.length) {
      throw new BadRequestException('工作流存在循环依赖');
    }
    return order;
  }

  private findFinalOutput(
    nodes: WorkflowNodeData[],
    context: ExecutionContext,
  ): Record<string, unknown> | null {
    const endNode = nodes.find((node) => node.type === 'end');
    if (endNode && context[endNode.id]) {
      return context[endNode.id].output as Record<string, unknown>;
    }
    return null;
  }
}
