import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Workflow } from '../../workflows/entities/workflow.entity';
import { NodeExecutionResult } from '../types';

@Entity('execution_logs')
export class ExecutionLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Workflow, { onDelete: 'CASCADE' })
  workflow: Workflow;

  @Index()
  @Column()
  workflowId: string;

  @Column({ type: 'jsonb' })
  nodeResults: NodeExecutionResult[];

  @Column({ type: 'jsonb', nullable: true })
  finalOutput: Record<string, unknown> | null;

  @Column({ type: 'enum', enum: ['pending', 'running', 'success', 'failed'], default: 'pending' })
  status: 'pending' | 'running' | 'success' | 'failed';

  @Column({ type: 'text', nullable: true })
  errorMessage: string | null;

  @Column({ type: 'int', nullable: true })
  executionTimeMs: number | null;

  @CreateDateColumn()
  createdAt: Date;
}
