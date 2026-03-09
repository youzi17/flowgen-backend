import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString, MaxLength } from 'class-validator';
import { WorkflowEdgeData, WorkflowNodeData } from '../entities/workflow.entity';

/**
 * 更新工作流请求 DTO
 * 所有字段均为可选，仅更新传入的字段
 */
export class UpdateWorkflowDto {
  /** 工作流名称，最长 200 字符（可选） */
  @ApiPropertyOptional({ description: '工作流名称', maxLength: 200 })
  @IsString()
  @IsOptional()
  @MaxLength(200)
  name?: string;

  /** 工作流描述（可选） */
  @ApiPropertyOptional({ description: '工作流描述' })
  @IsString()
  @IsOptional()
  description?: string;

  /** 节点列表（可选） */
  @ApiPropertyOptional({ description: '节点列表', type: 'array', items: { type: 'object' } })
  @IsArray()
  @IsOptional()
  nodes?: WorkflowNodeData[];

  /** 边列表（可选） */
  @ApiPropertyOptional({ description: '边列表', type: 'array', items: { type: 'object' } })
  @IsArray()
  @IsOptional()
  edges?: WorkflowEdgeData[];
}
