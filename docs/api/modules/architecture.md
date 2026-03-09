# FlowGen 后端架构文档

## 1. 项目概述

FlowGen 后端是一个基于 **NestJS + TypeScript + TypeORM + PostgreSQL** 的 RESTful API 服务，为前端 AI 工作流可视化编排平台提供：

- 工作流数据的持久化存储（替代前端 LocalForage）
- 真实 AI 模型调用（替代前端模拟调用）
- 工作流服务端执行引擎
- 用户认证与权限管理

---

## 2. 技术栈

| 类别 | 技术 | 版本 | 说明 |
|------|------|------|------|
| 框架 | NestJS | ^10.x | Node.js 企业级框架 |
| 语言 | TypeScript | ^5.x | 严格模式，禁止 any |
| ORM | TypeORM | ^0.3.x | 数据库操作 |
| 数据库 | PostgreSQL | ^15.x | 主数据库 |
| 认证 | JWT + Passport | - | 无状态认证 |
| 验证 | class-validator | - | DTO 校验 |
| 文档 | Swagger/OpenAPI | - | 自动生成 API 文档 |
| AI 集成 | OpenAI SDK / Anthropic SDK | - | AI 模型调用 |

---

## 3. 目录结构

```
backend/
├── src/
│   ├── main.ts                    # 应用入口
│   ├── app.module.ts              # 根模块
│   ├── common/                    # 公共模块
│   │   ├── dto/
│   │   │   └── api-response.dto.ts  # 统一响应 DTO
│   │   ├── decorators/
│   │   │   └── current-user.decorator.ts
│   │   ├── guards/
│   │   │   └── jwt-auth.guard.ts
│   │   ├── filters/
│   │   │   └── http-exception.filter.ts
│   │   └── interceptors/
│   │       └── response.interceptor.ts
│   ├── config/                    # 配置模块
│   │   ├── database.config.ts
│   │   └── app.config.ts
│   ├── modules/
│   │   ├── auth/                  # 认证模块
│   │   │   ├── auth.module.ts
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── strategies/
│   │   │   │   └── jwt.strategy.ts
│   │   │   └── dto/
│   │   │       ├── login.dto.ts
│   │   │       └── register.dto.ts
│   │   ├── users/                 # 用户模块
│   │   │   ├── users.module.ts
│   │   │   ├── users.controller.ts
│   │   │   ├── users.service.ts
│   │   │   ├── entities/
│   │   │   │   └── user.entity.ts
│   │   │   └── dto/
│   │   │       └── update-user.dto.ts
│   │   ├── workflows/             # 工作流模块（核心）
│   │   │   ├── workflows.module.ts
│   │   │   ├── workflows.controller.ts
│   │   │   ├── workflows.service.ts
│   │   │   ├── entities/
│   │   │   │   ├── workflow.entity.ts
│   │   │   │   ├── workflow-node.entity.ts
│   │   │   │   └── workflow-edge.entity.ts
│   │   │   └── dto/
│   │   │       ├── create-workflow.dto.ts
│   │   │       ├── update-workflow.dto.ts
│   │   │       └── workflow-response.dto.ts
│   │   ├── execution/             # 执行引擎模块
│   │   │   ├── execution.module.ts
│   │   │   ├── execution.controller.ts
│   │   │   ├── execution.service.ts
│   │   │   ├── engine/
│   │   │   │   ├── workflow-executor.ts   # 执行引擎（拓扑排序）
│   │   │   │   └── node-executor.ts       # 节点执行器
│   │   │   ├── nodes/                     # 各节点执行逻辑
│   │   │   │   ├── start.executor.ts
│   │   │   │   ├── end.executor.ts
│   │   │   │   ├── ai-chat.executor.ts
│   │   │   │   ├── condition.executor.ts
│   │   │   │   ├── data-process.executor.ts
│   │   │   │   └── text-output.executor.ts
│   │   │   ├── entities/
│   │   │   │   └── execution-log.entity.ts
│   │   │   └── dto/
│   │   │       ├── execute-workflow.dto.ts
│   │   │       └── execution-result.dto.ts
│   │   └── ai/                    # AI 集成模块
│   │       ├── ai.module.ts
│   │       ├── ai.service.ts
│   │       └── providers/
│   │           ├── openai.provider.ts
│   │           └── anthropic.provider.ts
├── docs/
│   └── api/
│       └── modules/
│           └── architecture.md    # 本文档
├── .env.example
├── package.json
├── tsconfig.json
└── nest-cli.json
```

---

## 4. 数据库设计

### 4.1 实体关系图

```
User (1) ──── (N) Workflow
Workflow (1) ──── (N) ExecutionLog
```

### 4.2 User 实体

```typescript
// users/entities/user.entity.ts
@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column()
  passwordHash: string;

  @Column({ nullable: true })
  displayName: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => Workflow, (workflow) => workflow.user)
  workflows: Workflow[];
}
```

### 4.3 Workflow 实体

工作流数据结构与前端 `WorkflowState` 对齐：

```typescript
// workflows/entities/workflow.entity.ts
@Entity('workflows')
export class Workflow {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  description: string;

  // 节点和边以 JSONB 存储，保持与前端数据结构完全一致
  @Column({ type: 'jsonb', default: '[]' })
  nodes: WorkflowNodeData[];

  @Column({ type: 'jsonb', default: '[]' })
  edges: WorkflowEdgeData[];

  @Column({ default: 1 })
  version: number;

  @ManyToOne(() => User, (user) => user.workflows)
  user: User;

  @Column()
  userId: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => ExecutionLog, (log) => log.workflow)
  executionLogs: ExecutionLog[];
}
```

**设计决策**：nodes 和 edges 使用 JSONB 存储，原因：
- 节点数据结构灵活（不同节点类型有不同 data 字段）
- 避免过度规范化带来的复杂 JOIN
- PostgreSQL JSONB 支持索引和查询

### 4.4 ExecutionLog 实体

```typescript
// execution/entities/execution-log.entity.ts
@Entity('execution_logs')
export class ExecutionLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Workflow, (workflow) => workflow.executionLogs)
  workflow: Workflow;

  @Column()
  workflowId: string;

  @Column({ type: 'jsonb' })
  nodeResults: NodeExecutionResult[];  // 每个节点的执行结果

  @Column({ type: 'jsonb', nullable: true })
  finalOutput: Record<string, unknown>;

  @Column({ default: 'pending' })
  status: 'pending' | 'running' | 'success' | 'failed';

  @Column({ nullable: true })
  errorMessage: string;

  @Column({ nullable: true })
  executionTimeMs: number;

  @CreateDateColumn()
  createdAt: Date;
}
```

---

## 5. API 接口设计

### 5.1 统一响应格式

所有接口使用 `src/common/dto/api-response.dto.ts` 定义的统一格式：

```typescript
{
  "success": true,
  "data": { ... },
  "message": "操作成功"
}

// 错误时
{
  "success": false,
  "message": "错误描述",
  "error": "ERROR_CODE"
}
```

### 5.2 认证接口 `/auth`

| 方法 | 路径 | 描述 | 认证 |
|------|------|------|------|
| POST | `/auth/register` | 注册 | 否 |
| POST | `/auth/login` | 登录，返回 JWT | 否 |
| GET | `/auth/me` | 获取当前用户信息 | 是 |

### 5.3 工作流接口 `/workflows`

| 方法 | 路径 | 描述 | 认证 |
|------|------|------|------|
| GET | `/workflows` | 获取当前用户所有工作流列表 | 是 |
| POST | `/workflows` | 创建工作流 | 是 |
| GET | `/workflows/:id` | 获取工作流详情（含节点和边） | 是 |
| PUT | `/workflows/:id` | 更新工作流（保存） | 是 |
| DELETE | `/workflows/:id` | 删除工作流 | 是 |
| POST | `/workflows/:id/duplicate` | 复制工作流 | 是 |
| GET | `/workflows/:id/export` | 导出工作流 JSON | 是 |
| POST | `/workflows/import` | 导入工作流 JSON | 是 |

### 5.4 执行接口 `/execution`

| 方法 | 路径 | 描述 | 认证 |
|------|------|------|------|
| POST | `/execution/:workflowId/run` | 执行工作流 | 是 |
| GET | `/execution/:workflowId/logs` | 获取执行历史 | 是 |
| GET | `/execution/logs/:logId` | 获取单次执行详情 | 是 |

---

## 6. 核心模块设计

### 6.1 工作流执行引擎

服务端执行引擎与前端 `WorkflowExecutor` 逻辑对齐，核心算法：

```
1. 构建有向图（节点 + 边）
2. 拓扑排序（Kahn 算法）检测循环依赖
3. 按拓扑顺序依次执行节点
4. 维护 ExecutionContext（节点输出传递给下游节点）
5. 记录每个节点的执行结果
```

**节点执行器注册表**：

```typescript
// execution/engine/node-executor.ts
const NODE_EXECUTORS: Record<NodeType, NodeExecutorFn> = {
  'start':        startExecutor,
  'end':          endExecutor,
  'ai-chat':      aiChatExecutor,
  'condition':    conditionExecutor,
  'data-process': dataProcessExecutor,
  'text-output':  textOutputExecutor,
};
```

### 6.2 AI 集成模块

AI 模块封装多个 AI 提供商，通过统一接口调用：

```typescript
// ai/ai.service.ts
interface AICallParams {
  model: string;
  prompt: string;
  temperature: number;
  maxTokens: number;
}

interface AICallResult {
  text: string;
  model: string;
  usage: { totalTokens: number };
}
```

支持的模型提供商（通过环境变量配置）：
- OpenAI（gpt-3.5-turbo、gpt-4 等）
- Anthropic（claude-3-sonnet 等）

### 6.3 认证流程

```
1. 用户 POST /auth/login → 验证邮箱密码
2. 返回 JWT Token（有效期 7 天）
3. 后续请求 Header 携带 Authorization: Bearer <token>
4. JwtAuthGuard 验证 Token → 注入 CurrentUser
```

---

## 7. 环境变量配置

```env
# 数据库
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=flowgen
DATABASE_USER=postgres
DATABASE_PASSWORD=your_password

# JWT
JWT_SECRET=your_jwt_secret
JWT_EXPIRES_IN=7d

# AI 提供商（至少配置一个）
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...

# 应用
PORT=3000
NODE_ENV=development
```

---

## 8. 前后端对接说明

### 8.1 前端改造点

前端目前使用 LocalForage 本地存储，接入后端后需要：

1. **WorkflowStore** 中的 `saveWorkflow` / `loadWorkflow` 改为调用后端 API
2. **WorkflowManager.vue** 的工作流列表改为从 API 获取
3. **ai-nodes.ts** 中的模拟 AI 调用改为调用后端 `/execution` 接口
4. 添加认证 Token 管理（登录/注销/Token 刷新）

### 8.2 数据结构兼容性

后端 Workflow 实体的 `nodes` 和 `edges` 字段与前端 `WorkflowState` 完全对齐：

| 前端类型 | 后端存储 | 说明 |
|---------|---------|------|
| `WorkflowNode[]` | `jsonb nodes` | 节点数组，含 id/type/position/data |
| `Edge[]` | `jsonb edges` | 边数组，含 id/source/target |
| `metadata.createdAt` | `createdAt` (Column) | 由数据库自动管理 |
| `metadata.version` | `version` (Column) | 每次保存递增 |

---

## 9. 开发阶段规划

### 阶段一：基础框架搭建
- NestJS 项目初始化
- 数据库连接配置（TypeORM + PostgreSQL）
- 统一响应 DTO、异常过滤器、响应拦截器
- Swagger 文档配置

### 阶段二：认证模块
- User 实体 + 注册/登录接口
- JWT 策略 + Guard
- CurrentUser 装饰器

### 阶段三：工作流 CRUD
- Workflow 实体
- 工作流增删改查接口
- 导入/导出功能

### 阶段四：执行引擎
- 拓扑排序执行引擎
- 各节点执行器实现
- ExecutionLog 记录

### 阶段五：AI 集成
- AI 服务封装
- ai-chat 节点接入真实 AI API
- 模型配置管理
