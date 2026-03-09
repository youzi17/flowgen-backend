import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { CreateWorkflowDto } from './dto/create-workflow.dto';
import { UpdateWorkflowDto } from './dto/update-workflow.dto';
import { ImportWorkflowDto } from './dto/import-workflow.dto';
import { WorkflowExport } from './dto/workflow-response.dto';
import { Workflow } from './entities/workflow.entity';

/**
 * 工作流服务
 * 负责工作流的 CRUD、复制、导入导出等核心业务逻辑
 */
@Injectable()
export class WorkflowsService {
  private readonly logger = new Logger(WorkflowsService.name);

  constructor(
    @InjectRepository(Workflow)
    private readonly workflowsRepository: Repository<Workflow>,
  ) {}

  /**
   * 获取用户的工作流列表
   * 使用 select 排除 nodes/edges 大字段，按更新时间倒序
   */
  async listByUser(userId: string): Promise<Workflow[]> {
    return this.workflowsRepository.find({
      where: { userId },
      select: ['id', 'name', 'description', 'version', 'userId', 'createdAt', 'updatedAt'],
      order: { updatedAt: 'DESC' },
    });
  }

  /** 创建工作流 */
  async create(userId: string, dto: CreateWorkflowDto): Promise<Workflow> {
    const workflow = this.workflowsRepository.create({
      name: dto.name,
      description: dto.description ?? null,
      nodes: dto.nodes ?? [],
      edges: dto.edges ?? [],
      version: 1,
      userId,
    });
    const saved = await this.workflowsRepository.save(workflow);
    this.logger.log(`用户 ${userId} 创建工作流: ${saved.id} (${saved.name})`);
    return saved;
  }

  /**
   * 根据 ID 获取工作流详情
   * 同时校验所属用户权限
   */
  async getById(userId: string, id: string): Promise<Workflow> {
    const workflow = await this.workflowsRepository.findOne({ where: { id } });
    if (!workflow) {
      throw new NotFoundException('工作流不存在');
    }
    if (workflow.userId !== userId) {
      throw new ForbiddenException('无权访问该工作流');
    }
    return workflow;
  }

  /** 更新工作流，版本号自增 */
  async update(userId: string, id: string, dto: UpdateWorkflowDto): Promise<Workflow> {
    const workflow = await this.getById(userId, id);
    if (dto.name !== undefined) {
      workflow.name = dto.name;
    }
    if (dto.description !== undefined) {
      workflow.description = dto.description;
    }
    if (dto.nodes !== undefined) {
      workflow.nodes = dto.nodes;
    }
    if (dto.edges !== undefined) {
      workflow.edges = dto.edges;
    }
    workflow.version += 1;
    const saved = await this.workflowsRepository.save(workflow);
    this.logger.log(`用户 ${userId} 更新工作流: ${id} -> v${saved.version}`);
    return saved;
  }

  /** 删除工作流 */
  async delete(userId: string, id: string): Promise<void> {
    const workflow = await this.getById(userId, id);
    await this.workflowsRepository.remove(workflow);
    this.logger.log(`用户 ${userId} 删除工作流: ${id}`);
  }

  /**
   * 复制工作流
   * 重新生成所有节点和边的 ID，并更新边的 source/target 引用
   */
  async duplicate(userId: string, id: string): Promise<Workflow> {
    const workflow = await this.getById(userId, id);
    /* 建立旧节点 ID -> 新节点 ID 的映射 */
    const nodeIdMap = new Map<string, string>();
    const nodes = workflow.nodes.map((node) => {
      const newId = randomUUID();
      nodeIdMap.set(node.id, newId);
      return { ...node, id: newId };
    });
    /* 重新映射边的 source/target */
    const edges = workflow.edges.map((edge) => ({
      ...edge,
      id: randomUUID(),
      source: nodeIdMap.get(edge.source) ?? edge.source,
      target: nodeIdMap.get(edge.target) ?? edge.target,
    }));

    const clone = this.workflowsRepository.create({
      name: `${workflow.name}（副本）`,
      description: workflow.description,
      nodes,
      edges,
      version: 1,
      userId,
    });
    const saved = await this.workflowsRepository.save(clone);
    this.logger.log(`用户 ${userId} 复制工作流: ${id} -> ${saved.id}`);
    return saved;
  }

  /** 导出工作流为标准格式 */
  async export(userId: string, id: string): Promise<WorkflowExport> {
    const workflow = await this.getById(userId, id);
    this.logger.log(`用户 ${userId} 导出工作流: ${id}`);
    return {
      id: workflow.id,
      name: workflow.name,
      description: workflow.description,
      nodes: workflow.nodes,
      edges: workflow.edges,
      metadata: {
        createdAt: workflow.createdAt.toISOString(),
        updatedAt: workflow.updatedAt.toISOString(),
        version: workflow.version,
      },
    };
  }

  /** 导入工作流，生成新的实体（不复用原始 ID） */
  async import(userId: string, dto: ImportWorkflowDto): Promise<Workflow> {
    const workflow = this.workflowsRepository.create({
      name: dto.name,
      description: dto.description ?? null,
      nodes: dto.nodes,
      edges: dto.edges,
      version: 1,
      userId,
    });
    const saved = await this.workflowsRepository.save(workflow);
    this.logger.log(`用户 ${userId} 导入工作流: ${saved.id} (${saved.name})`);
    return saved;
  }
}
