import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { WorkflowEdgeData, WorkflowNodeData } from '../entities/workflow.entity';

/**
 * 创建工作流请求 DTO
 * 用于验证创建工作流时的请求参数
 */
export class CreateWorkflowDto {
  /** 工作流名称，1~200 字符 */
  @ApiProperty({ description: '工作流名称', minLength: 1, maxLength: 200, example: '我的工作流' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name: string;

  /** 工作流描述（可选） */
  @ApiPropertyOptional({ description: '工作流描述' })
  @IsString()
  @IsOptional()
  description?: string;

  /** 初始节点列表（可选，默认为空数组） */
  @ApiPropertyOptional({ description: '初始节点列表', type: 'array', items: { type: 'object' } })
  @IsArray()
  @IsOptional()
  nodes?: WorkflowNodeData[];

  /** 初始边列表（可选，默认为空数组） */
  @ApiPropertyOptional({ description: '初始边列表', type: 'array', items: { type: 'object' } })
  @IsArray()
  @IsOptional()
  edges?: WorkflowEdgeData[];
}
