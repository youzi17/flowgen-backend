import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';

/** 工作流节点数据结构（对应 React Flow 的 Node） */
export interface WorkflowNodeData {
  /** 节点唯一标识 */
  id: string;
  /** 节点类型 */
  type: string;
  /** 节点在画布上的坐标 */
  position: { x: number; y: number };
  /** 节点业务数据 */
  data: Record<string, unknown>;
  /** 节点宽度（可选） */
  width?: number;
  /** 节点高度（可选） */
  height?: number;
}

/** 工作流边数据结构（对应 React Flow 的 Edge） */
export interface WorkflowEdgeData {
  /** 边唯一标识 */
  id: string;
  /** 源节点 ID */
  source: string;
  /** 目标节点 ID */
  target: string;
  /** 源节点连接点 */
  sourceHandle?: string;
  /** 目标节点连接点 */
  targetHandle?: string;
  /** 边标签文本 */
  label?: string;
}

/**
 * 工作流实体
 * 存储用户创建的工作流定义，包含节点和边的 JSON 数据
 */
@Entity('workflows')
export class Workflow {
  /** 工作流唯一标识（UUID） */
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** 工作流名称，最长 200 字符 */
  @Column({ length: 200 })
  name: string;

  /** 工作流描述，可为空 */
  @Column({ type: 'text', nullable: true })
  description: string | null;

  /** 工作流节点列表（JSONB 存储） */
  @Column({ type: 'jsonb', default: '[]' })
  nodes: WorkflowNodeData[];

  /** 工作流边列表（JSONB 存储） */
  @Column({ type: 'jsonb', default: '[]' })
  edges: WorkflowEdgeData[];

  /** 工作流版本号，每次更新自增 */
  @Column({ default: 1 })
  version: number;

  /** 所属用户（多对一关系，级联删除） */
  @ManyToOne(() => User, (user) => user.workflows, { onDelete: 'CASCADE' })
  user: User;

  /** 所属用户 ID（建立索引加速查询） */
  @Index()
  @Column()
  userId: string;

  /** 创建时间 */
  @CreateDateColumn()
  createdAt: Date;

  /** 更新时间 */
  @UpdateDateColumn()
  updatedAt: Date;
}
