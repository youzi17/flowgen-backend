# 模块文档：工作流模块（Workflows）

## 1. 模块职责

Workflows 模块负责工作流数据的持久化管理：

- 工作流 CRUD（创建、读取、更新、删除）
- 工作流列表查询（按当前用户隔离，按更新时间倒序排列）
- 工作流复制
- 工作流导入/导出（JSON 格式，与前端 `WorkflowState` 兼容）

---

## 2. 目录结构

```
src/modules/workflows/
├── workflows.module.ts
├── workflows.controller.ts
├── workflows.service.ts
├── entities/
│   └── workflow.entity.ts
└── dto/
    ├── create-workflow.dto.ts
    ├── update-workflow.dto.ts
    ├── import-workflow.dto.ts
    └── workflow-response.dto.ts
```

---

## 3. 实体设计

### Workflow 实体

**文件**：`src/modules/workflows/entities/workflow.entity.ts`

nodes 和 edges 使用 PostgreSQL JSONB 存储，与前端 `WorkflowState` 数据结构对齐，避免过度规范化。

```typescript
/** 工作流节点数据（JSONB 存储） */
interface WorkflowNodeData {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: Record<string, unknown>;
  width?: number;
  height?: number;
}

/** 工作流边数据（JSONB 存储） */
interface WorkflowEdgeData {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  label?: string;
}

@Entity('workflows')
export class Workflow {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 200 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'jsonb', default: '[]' })
  nodes: WorkflowNodeData[];

  @Column({ type: 'jsonb', default: '[]' })
  edges: WorkflowEdgeData[];

  @Column({ default: 1 })
  version: number;

  @ManyToOne(() => User, (user) => user.workflows, { onDelete: 'CASCADE' })
  user: User;

  @Index()
  @Column()
  userId: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
```

**数据库表**：`workflows`

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | uuid | PK | 主键 |
| name | varchar(200) | NOT NULL | 工作流名称（最大200字符） |
| description | text | NULL | 描述 |
| nodes | jsonb | NOT NULL, DEFAULT '[]' | 节点数组 |
| edges | jsonb | NOT NULL, DEFAULT '[]' | 边数组 |
| version | int | NOT NULL, DEFAULT 1 | 版本号，每次保存递增 |
| userId | uuid | FK → users.id, INDEX | 所属用户（有索引） |
| createdAt | timestamp | NOT NULL | 创建时间 |
| updatedAt | timestamp | NOT NULL | 最后更新时间 |

---

## 4. DTO 设计

### CreateWorkflowDto

```typescript
export class CreateWorkflowDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsArray()
  @IsOptional()
  nodes?: WorkflowNodeData[];

  @IsArray()
  @IsOptional()
  edges?: WorkflowEdgeData[];
}
```

### UpdateWorkflowDto

```typescript
export class UpdateWorkflowDto {
  @IsString()
  @MaxLength(200)
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsArray()
  @IsOptional()
  nodes?: WorkflowNodeData[];

  @IsArray()
  @IsOptional()
  edges?: WorkflowEdgeData[];
}
```

### ImportWorkflowDto

导入时忽略原始 ID，由后端生成新 ID。

```typescript
class ImportMetadataDto {
  @IsString()
  createdAt: string;

  @IsString()
  updatedAt: string;

  @IsOptional()
  version?: number;
}

export class ImportWorkflowDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name: string;

  @IsString()
  @IsOptional()
  description?: string | null;

  @IsArray()
  nodes: WorkflowNodeData[];

  @IsArray()
  edges: WorkflowEdgeData[];

  @ValidateNested()
  @Type(() => ImportMetadataDto)
  @IsOptional()
  metadata?: ImportMetadataDto;
}
```

### WorkflowResponseDto

列表接口返回精简字段，详情接口返回完整字段：

```typescript
/** 列表项（不含 nodes/edges，减少传输量） */
export class WorkflowListItemDto {
  id: string;
  name: string;
  description: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

/** 详情（含完整 nodes/edges） */
export class WorkflowDetailDto extends WorkflowListItemDto {
  nodes: WorkflowNodeData[];
  edges: WorkflowEdgeData[];
}

/** 导出格式（与前端 WorkflowState 兼容） */
export interface WorkflowExport {
  id: string;
  name: string;
  description: string | null;
  nodes: WorkflowNodeData[];
  edges: WorkflowEdgeData[];
  metadata: {
    createdAt: string;
    updatedAt: string;
    version: number;
  };
}
```

---

## 5. 接口设计

所有接口需要 `JwtAuthGuard`，数据按 `userId` 隔离。`:id` 参数使用 `ParseUUIDPipe` 校验格式。

### GET `/api/workflows` — 获取工作流列表

**业务逻辑**：查询当前用户的所有工作流，按 `updatedAt DESC` 排序，返回列表项（不含 nodes/edges）

**响应**：

```json
{
  "success": true,
  "data": [
    { "id": "uuid", "name": "我的工作流", "description": null, "version": 3, "createdAt": "...", "updatedAt": "..." }
  ],
  "message": "操作成功"
}
```

---

### POST `/api/workflows` — 创建工作流

**请求体**：`CreateWorkflowDto`

**业务逻辑**：创建工作流，`userId` 从 `@CurrentUser()` 注入，`version` 初始为 1

---

### GET `/api/workflows/:id` — 获取工作流详情

**业务逻辑**：
1. 查询工作流，不存在抛 `NotFoundException`
2. 校验 `userId` 归属，不属于当前用户抛 `ForbiddenException`
3. 返回完整 `WorkflowDetailDto`（含 nodes/edges）

---

### PUT `/api/workflows/:id` — 更新工作流（保存）

**请求体**：`UpdateWorkflowDto`

**业务逻辑**：
1. 归属校验
2. 更新字段，`version` 自动 +1
3. `updatedAt` 由 TypeORM `@UpdateDateColumn` 自动更新

---

### DELETE `/api/workflows/:id` — 删除工作流

**业务逻辑**：归属校验后删除

---

### POST `/api/workflows/:id/duplicate` — 复制工作流

**业务逻辑**：
1. 查询源工作流（归属校验）
2. 创建新工作流，name 加 `（副本）`后缀，version 重置为 1
3. nodes/edges 深拷贝，所有节点 id 重新生成（避免 id 冲突）

---

### GET `/api/workflows/:id/export` — 导出工作流 JSON

**业务逻辑**：返回 `WorkflowExport` 格式，与前端 `WorkflowState` 兼容

**响应 data 结构**：

```json
{
  "id": "uuid",
  "name": "工作流名称",
  "description": "",
  "nodes": [...],
  "edges": [...],
  "metadata": {
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z",
    "version": 3
  }
}
```

---

### POST `/api/workflows/import` — 导入工作流 JSON

**请求体**：`ImportWorkflowDto`

**业务逻辑**：
1. 校验请求体结构（name、nodes、edges 必填）
2. 忽略原 id 和 metadata，生成新 id，version 重置为 1
3. 以当前用户身份创建新工作流

---

## 6. 模块依赖

```
WorkflowsModule
  ├── imports: TypeOrmModule.forFeature([Workflow]), AuthModule（用于 JwtAuthGuard）
  ├── providers: WorkflowsService
  ├── controllers: WorkflowsController
  └── exports: WorkflowsService（供 ExecutionModule 查询工作流）
```

---

## 7. 完成标准

- [x] `GET /api/workflows` 返回当前用户工作流列表（不含 nodes/edges）
- [x] `POST /api/workflows` 创建工作流成功
- [x] `GET /api/workflows/:id` 返回完整工作流（含 nodes/edges）
- [x] `PUT /api/workflows/:id` 保存后 version +1
- [x] `DELETE /api/workflows/:id` 删除成功
- [x] 访问其他用户的工作流返回 403
- [x] 导出 JSON 可被前端直接导入
- [x] 编译无 TypeScript 错误
- [x] `:id` 参数使用 ParseUUIDPipe 校验
- [x] Service 层有 Logger 日志输出
- [x] name 字段有 MaxLength(200) 限制
