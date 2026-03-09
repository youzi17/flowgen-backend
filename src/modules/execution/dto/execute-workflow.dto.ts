import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional } from 'class-validator';

export class ExecuteWorkflowDto {
  @ApiPropertyOptional({ description: '初始变量，键值对形式传入执行上下文', type: 'object', example: { input: 'hello' } })
  @IsObject()
  @IsOptional()
  initialVariables?: Record<string, unknown>;
}
