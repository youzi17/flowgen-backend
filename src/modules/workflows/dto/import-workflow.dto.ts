import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { WorkflowEdgeData, WorkflowNodeData } from '../entities/workflow.entity';

/** 导入工作流的元数据 DTO */
class ImportMetadataDto {
  /** 原始创建时间（ISO 字符串） */
  @ApiProperty({ description: '原始创建时间（ISO 8601）', example: '2025-01-01T00:00:00.000Z' })
  @IsString()
  createdAt: string;

  /** 原始更新时间（ISO 字符串） */
  @ApiProperty({ description: '原始更新时间（ISO 8601）', example: '2025-01-01T00:00:00.000Z' })
  @IsString()
  updatedAt: string;

  /** 原始版本号（可选） */
  @ApiPropertyOptional({ description: '原始版本号', example: 1 })
  @IsOptional()
  version?: number;
}

/**
 * 导入工作流请求 DTO
 * 导入时不使用原始 ID，由系统重新生成
 */
export class ImportWorkflowDto {
  /** 工作流名称，1~200 字符 */
  @ApiProperty({ description: '工作流名称', minLength: 1, maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name: string;

  /** 工作流描述（可选） */
  @ApiPropertyOptional({ description: '工作流描述', nullable: true })
  @IsString()
  @IsOptional()
  description?: string | null;

  /** 节点列表 */
  @ApiProperty({ description: '节点列表', type: 'array', items: { type: 'object' } })
  @IsArray()
  nodes: WorkflowNodeData[];

  /** 边列表 */
  @ApiProperty({ description: '边列表', type: 'array', items: { type: 'object' } })
  @IsArray()
  edges: WorkflowEdgeData[];

  /** 导入元数据（可选，保留原始时间信息） */
  @ApiPropertyOptional({ description: '导入元数据，保留原始时间信息', type: ImportMetadataDto })
  @ValidateNested()
  @Type(() => ImportMetadataDto)
  @IsOptional()
  metadata?: ImportMetadataDto;
}
