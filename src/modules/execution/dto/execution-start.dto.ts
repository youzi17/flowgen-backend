import { ApiProperty } from '@nestjs/swagger';

/**
 * 异步执行启动响应 — POST /execution/:workflowId/run 返回 202
 */
export class ExecutionStartDto {
  @ApiProperty({ description: '执行日志 ID（UUID），用于 SSE 订阅' })
  logId: string;

  @ApiProperty({ description: '执行状态', enum: ['running'] })
  status: 'running';
}
