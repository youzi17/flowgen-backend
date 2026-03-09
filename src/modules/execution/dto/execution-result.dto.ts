import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NodeExecutionResult } from '../types';

export class ExecutionResultDto {
  @ApiProperty({ description: '执行日志 ID（UUID）' })
  logId: string;

  @ApiProperty({ description: '执行状态', enum: ['success', 'failed'] })
  status: 'success' | 'failed';

  @ApiPropertyOptional({ description: '最终输出结果', nullable: true, type: 'object' })
  finalOutput: Record<string, unknown> | null;

  @ApiProperty({ description: '各节点执行结果', type: 'array', items: { type: 'object' } })
  nodeResults: NodeExecutionResult[];

  @ApiProperty({ description: '总执行耗时（毫秒）' })
  executionTimeMs: number;

  @ApiPropertyOptional({ description: '错误信息（仅失败时存在）' })
  errorMessage?: string;
}
