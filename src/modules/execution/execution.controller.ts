import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Sse,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { OnEvent } from '@nestjs/event-emitter';
import { Observable, Subject, filter, map, takeUntil, timer } from 'rxjs';
import { ApiResponseDto } from '../../common/dto/api-response.dto';
import { MSG_EXECUTION_STARTED } from '../../common/constants/messages';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { ExecuteWorkflowDto } from './dto/execute-workflow.dto';
import { ExecutionStartDto } from './dto/execution-start.dto';
import { ExecutionService } from './execution.service';
import { ExecutionLog } from './entities/execution-log.entity';
import {
  ExecutionStartedEvent,
  NodeStartEvent,
  NodeCompleteEvent,
  ExecutionCompletedEvent,
  ExecutionFailedEvent,
  ExecutionSsePayload,
} from './events/execution.events';

/** 执行日志列表项（不含 nodeResults 大字段） */
interface ExecutionLogSummary {
  id: string;
  workflowId: string;
  status: ExecutionLog['status'];
  executionTimeMs: number | null;
  createdAt: Date;
}

/** SSE MessageEvent 结构 */
interface MessageEvent {
  data: string;
}

// SSE 连接超时：5 分钟
const SSE_TIMEOUT_MS = 5 * 60 * 1000;

@ApiTags('execution')
@Controller('execution')
export class ExecutionController {
  /** 全局事件总线 — 所有 SSE 连接共享，按 logId 过滤 */
  private readonly sseSubject = new Subject<ExecutionSsePayload>();

  constructor(private readonly executionService: ExecutionService) {}

  // ─── EventEmitter 监听 → 转发到 Subject ──────────

  @OnEvent('execution.started')
  handleStarted(event: ExecutionStartedEvent): void {
    this.sseSubject.next({
      type: 'execution.started',
      logId: event.logId,
    });
  }

  @OnEvent('execution.node.start')
  handleNodeStart(event: NodeStartEvent): void {
    this.sseSubject.next({
      type: 'node.start',
      logId: event.logId,
      nodeId: event.nodeId,
      nodeType: event.nodeType,
    });
  }

  @OnEvent('execution.node.complete')
  handleNodeComplete(event: NodeCompleteEvent): void {
    this.sseSubject.next({
      type: 'node.complete',
      logId: event.logId,
      nodeId: event.nodeId,
      result: event.result,
    });
  }

  @OnEvent('execution.completed')
  handleCompleted(event: ExecutionCompletedEvent): void {
    this.sseSubject.next({
      type: 'execution.completed',
      logId: event.logId,
      finalOutput: event.finalOutput,
      executionTimeMs: event.executionTimeMs,
    });
  }

  @OnEvent('execution.failed')
  handleFailed(event: ExecutionFailedEvent): void {
    this.sseSubject.next({
      type: 'execution.failed',
      logId: event.logId,
      errorMessage: event.errorMessage,
    });
  }

  // ─── HTTP 端点 ────────────────────────────────────

  @Post(':workflowId/run')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '异步执行工作流', description: '触发指定工作流的异步执行，立即返回 logId，通过 SSE 订阅进度' })
  @ApiParam({ name: 'workflowId', description: '工作流 ID（UUID）' })
  @ApiResponse({ status: 202, description: '执行已启动，返回 logId' })
  @ApiResponse({ status: 401, description: '未认证' })
  @ApiResponse({ status: 404, description: '工作流不存在' })
  async run(
    @CurrentUser() user: AuthenticatedUser,
    @Param('workflowId', ParseUUIDPipe) workflowId: string,
    @Body() dto: ExecuteWorkflowDto,
  ): Promise<ApiResponseDto<ExecutionStartDto>> {
    const result = await this.executionService.startExecution(user.id, workflowId, dto);
    return ApiResponseDto.ok(result, MSG_EXECUTION_STARTED);
  }

  /**
   * SSE 端点 — 实时推送执行进度
   * 不加 JwtAuthGuard，因为 EventSource 不支持自定义 Header
   * logId 为 UUID，不可猜测，安全性可接受
   */
  @Sse(':logId/events')
  @ApiOperation({ summary: '订阅执行进度（SSE）', description: '通过 Server-Sent Events 实时接收节点级执行进度' })
  @ApiParam({ name: 'logId', description: '执行日志 ID（UUID）' })
  events(
    @Param('logId', ParseUUIDPipe) logId: string,
  ): Observable<MessageEvent> {
    return this.sseSubject.asObservable().pipe(
      // 只推送当前 logId 的事件
      filter((payload) => payload.logId === logId),
      // 转为 SSE MessageEvent 格式
      map((payload) => ({ data: JSON.stringify(payload) })),
      // 5 分钟超时自动断开
      takeUntil(timer(SSE_TIMEOUT_MS)),
    );
  }

  @Get(':workflowId/logs')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取执行日志列表', description: '返回指定工作流的执行日志摘要（不含节点结果详情）' })
  @ApiParam({ name: 'workflowId', description: '工作流 ID（UUID）' })
  @ApiResponse({ status: 200, description: '执行日志列表' })
  @ApiResponse({ status: 401, description: '未认证' })
  async listLogs(
    @CurrentUser() user: AuthenticatedUser,
    @Param('workflowId', ParseUUIDPipe) workflowId: string,
  ): Promise<ApiResponseDto<ExecutionLogSummary[]>> {
    const logs = await this.executionService.listLogs(user.id, workflowId);
    const items: ExecutionLogSummary[] = logs.map((log) => ({
      id: log.id,
      workflowId: log.workflowId,
      status: log.status,
      executionTimeMs: log.executionTimeMs,
      createdAt: log.createdAt,
    }));
    return ApiResponseDto.ok(items);
  }

  @Get('logs/:logId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取执行日志详情', description: '返回单条执行日志的完整数据，包含各节点执行结果' })
  @ApiParam({ name: 'logId', description: '执行日志 ID（UUID）' })
  @ApiResponse({ status: 200, description: '执行日志详情' })
  @ApiResponse({ status: 401, description: '未认证' })
  @ApiResponse({ status: 404, description: '日志不存在' })
  async getLog(
    @CurrentUser() user: AuthenticatedUser,
    @Param('logId', ParseUUIDPipe) logId: string,
  ): Promise<ApiResponseDto<ExecutionLog>> {
    const log = await this.executionService.getLog(user.id, logId);
    return ApiResponseDto.ok(log);
  }
}
