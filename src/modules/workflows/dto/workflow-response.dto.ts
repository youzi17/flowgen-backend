import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { WorkflowEdgeData, WorkflowNodeData } from '../entities/workflow.entity';

/**
 * 工作流列表项 DTO
 * 用于列表接口返回，不包含 nodes/edges 大字段
 */
export class WorkflowListItemDto {
  @ApiProperty({ description: '工作流 ID（UUID）' })
  id: string;

  @ApiProperty({ description: '工作流名称' })
  name: string;

  @ApiPropertyOptional({ description: '工作流描述', nullable: true })
  description: string | null;

  @ApiProperty({ description: '版本号' })
  version: number;

  @ApiProperty({ description: '创建时间' })
  createdAt: Date;

  @ApiProperty({ description: '更新时间' })
  updatedAt: Date;
}

/**
 * 工作流详情 DTO
 * 包含完整的节点和边数据
 */
export class WorkflowDetailDto extends WorkflowListItemDto {
  @ApiProperty({ description: '节点列表', type: 'array', items: { type: 'object' } })
  nodes: WorkflowNodeData[];

  @ApiProperty({ description: '边列表', type: 'array', items: { type: 'object' } })
  edges: WorkflowEdgeData[];
}

/** 导出元数据 */
class WorkflowExportMetadata {
  @ApiProperty({ description: '创建时间（ISO 8601）' })
  createdAt: string;

  @ApiProperty({ description: '更新时间（ISO 8601）' })
  updatedAt: string;

  @ApiProperty({ description: '版本号' })
  version: number;
}

/**
 * 工作流导出数据 DTO
 * 用于导出接口返回，包含元数据信息
 */
export class WorkflowExportDto {
  @ApiProperty({ description: '工作流 ID（UUID）' })
  id: string;

  @ApiProperty({ description: '工作流名称' })
  name: string;

  @ApiPropertyOptional({ description: '工作流描述', nullable: true })
  description: string | null;

  @ApiProperty({ description: '节点列表', type: 'array', items: { type: 'object' } })
  nodes: WorkflowNodeData[];

  @ApiProperty({ description: '边列表', type: 'array', items: { type: 'object' } })
  edges: WorkflowEdgeData[];

  @ApiProperty({ description: '导出元数据', type: WorkflowExportMetadata })
  metadata: WorkflowExportMetadata;
}

/**
 * 工作流导出数据结构
 * @deprecated 使用 WorkflowExportDto 代替
 */
export type WorkflowExport = WorkflowExportDto;
