import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Repository } from 'typeorm';
import { AiService } from '../ai/ai.service';
import { WorkflowsService } from '../workflows/workflows.service';
import { WorkflowNodeData, WorkflowEdgeData } from '../workflows/entities/workflow.entity';
import { ExecutionLog } from './entities/execution-log.entity';
import { WorkflowExecutor } from './engine/workflow-executor';
import { ExecuteWorkflowDto } from './dto/execute-workflow.dto';
import { ExecutionStartDto } from './dto/execution-start.dto';
import {
  EXECUTION_FAILED,
  ExecutionFailedEvent,
} from './events/execution.events';

@Injectable()
export class ExecutionService {
  private readonly logger = new Logger(ExecutionService.name);

  constructor(
    @InjectRepository(ExecutionLog)
    private readonly logsRepository: Repository<ExecutionLog>,
    private readonly workflowsService: WorkflowsService,
    private readonly workflowExecutor: WorkflowExecutor,
    private readonly aiService: AiService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * 启动异步执行 — 立即返回 logId，后台 fire-and-forget
   */
  async startExecution(
    userId: string,
    workflowId: string,
    dto: ExecuteWorkflowDto,
  ): Promise<ExecutionStartDto> {
    const workflow = await this.workflowsService.getById(userId, workflowId);

    // 创建执行日志记录
    const log = this.logsRepository.create({
      workflowId: workflow.id,
      status: 'running',
      nodeResults: [],
    });
    const saved = await this.logsRepository.save(log);

    // fire-and-forget：后台执行，不阻塞 HTTP 响应
    this.runInBackground(saved.id, workflow.nodes, workflow.edges, dto);

    return { logId: saved.id, status: 'running' };
  }

  /**
   * 后台执行工作流，完成后更新 ExecutionLog
   */
  private runInBackground(
    logId: string,
    nodes: WorkflowNodeData[],
    edges: WorkflowEdgeData[],
    dto: ExecuteWorkflowDto,
  ): void {
    // 使用 void + catch 确保不会产生 unhandled rejection
    void (async () => {
      try {
        const result = await this.workflowExecutor.execute(
          nodes,
          edges,
          { aiService: this.aiService, initialVariables: dto.initialVariables },
          logId,
        );

        // 使用 save() 而非 update()，避免 TypeORM DeepPartial 对 JSONB 字段的类型限制
        const log = await this.logsRepository.findOneByOrFail({ id: logId });
        log.status = 'success';
        log.nodeResults = result.nodeResults;
        log.finalOutput = result.finalOutput;
        log.executionTimeMs = result.executionTimeMs;
        await this.logsRepository.save(log);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : '执行失败';
        this.logger.error(`工作流执行失败 [logId=${logId}]: ${errorMessage}`);

        await this.logsRepository.update(logId, {
          status: 'failed',
          errorMessage,
        });

        // 发射失败事件，SSE 端点会转发给前端
        this.eventEmitter.emit(EXECUTION_FAILED, new ExecutionFailedEvent(logId, errorMessage));
      }
    })();
  }

  async listLogs(userId: string, workflowId: string): Promise<ExecutionLog[]> {
    await this.workflowsService.getById(userId, workflowId);
    return this.logsRepository.find({
      where: { workflowId },
      order: { createdAt: 'DESC' },
    });
  }

  async getLog(userId: string, logId: string): Promise<ExecutionLog> {
    const log = await this.logsRepository.findOne({ where: { id: logId } });
    if (!log) {
      throw new NotFoundException('执行日志不存在');
    }
    await this.workflowsService.getById(userId, log.workflowId);
    return log;
  }
}
