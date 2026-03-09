# 模块文档：执行引擎模块（Execution）

## 1. 模块职责

Execution 模块负责在服务端执行工作流，替代前端的 `WorkflowExecutor`：

- 接收执行请求，触发工作流执行
- 拓扑排序确定节点执行顺序（与前端算法一致）
- 按顺序调用各节点执行器
- 记录每次执行的完整日志（`ExecutionLog`）
- 提供执行历史查询接口

---

## 2. 目录结构

```
src/modules/execution/
├── execution.module.ts
├── execution.controller.ts
├── execution.service.ts
├── engine/
│   ├── workflow-executor.ts     # 拓扑排序 + 执行调度
│   └── node-executor.ts        # 节点执行器注册表
├── nodes/                      # 各节点执行逻辑
│   ├── start.executor.ts
│   ├── end.executor.ts
│   ├── ai-chat.executor.ts     # 调用 AiService
│   ├── condition.executor.ts
│   ├── data-process.executor.ts
│   └── text-output.executor.ts
├── entities/
│   └── execution-log.entity.ts
└── dto/
    ├── execute-workflow.dto.ts
    └── execution-result.dto.ts
```

---

## 3. 实体设计

### ExecutionLog 实体

**文件**：`src/modules/execution/entities/execution-log.entity.ts`

```typescript
@Entity('execution_logs')
export class ExecutionLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Workflow, { onDelete: 'CASCADE' })
  workflow: Workflow;

  @Column()
  workflowId: string;

  // 每个节点的执行结果，key 为 nodeId
  @Column({ type: 'jsonb' })
  nodeResults: NodeExecutionResult[];

  // 工作流最终输出（end 节点的输出）
  @Column({ type: 'jsonb', nullable: true })
  finalOutput: Record<string, unknown> | null;

  @Column({
    type: 'varchar',
    default: 'pending'
  })
  status: 'pending' | 'running' | 'success' | 'failed';

  @Column({ nullable: true })
  errorMessage: string;

  @Column({ nullable: true })
  executionTimeMs: number;

  @CreateDateColumn()
  createdAt: Date;
}
```

**数据库表**：`execution_logs`

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | uuid | PK | 主键 |
| workflowId | uuid | FK → workflows.id | 所属工作流 |
| nodeResults | jsonb | NOT NULL | 各节点执行结果 |
| finalOutput | jsonb | NULL | 最终输出 |
| status | varchar | NOT NULL | pending/running/success/failed |
| errorMessage | varchar | NULL | 失败原因 |
| executionTimeMs | int | NULL | 总执行耗时（毫秒） |
| createdAt | timestamp | NOT NULL | 执行时间 |

---

## 4. 核心类型定义

```typescript
// 节点执行结果（与前端 ExecutionContext 对齐）
interface NodeExecutionResult {
  nodeId: string;
  success: boolean;
  output: unknown;
  error?: string;
  executionTimeMs: number;
}

// 执行上下文：key 为 nodeId，value 为该节点的执行结果
type ExecutionContext = Record<string, NodeExecutionResult>;

// 节点执行器函数签名
type NodeExecutorFn = (
  node: WorkflowNodeData,
  context: ExecutionContext,
  services: ExecutorServices,  // 注入 AiService 等外部服务
) => Promise<NodeExecutionResult>;

// 注入给节点执行器的外部服务
interface ExecutorServices {
  aiService: AiService;
}
```

---

## 5. 执行引擎设计

### WorkflowExecutor

**文件**：`src/modules/execution/engine/workflow-executor.ts`

核心算法与前端 `executor.ts` 完全一致（Kahn 拓扑排序），移植到后端：

```
执行流程：
1. 构建邻接表和入度表
2. 将所有入度为 0 的节点加入队列
3. 循环取队首节点执行，执行完后减少其后继节点入度
4. 若后继节点入度变为 0，加入队列
5. 执行完毕后检查：已执行节点数 ≠ 总节点数 → 存在环，抛异常
```

**条件节点的分支处理**：

condition 节点有 true/false 两个输出端口（`sourceHandle`）。执行引擎在处理后继节点时，需根据 condition 节点的输出结果（`outputPort: 'true' | 'false'`）决定激活哪条分支，未激活分支的节点跳过执行。

### NodeExecutor 注册表

**文件**：`src/modules/execution/engine/node-executor.ts`

```typescript
const NODE_EXECUTORS: Record<string, NodeExecutorFn> = {
  'start':        startExecutor,
  'end':          endExecutor,
  'ai-chat':      aiChatExecutor,
  'condition':    conditionExecutor,
  'data-process': dataProcessExecutor,
  'text-output':  textOutputExecutor,
};
```

---

## 6. 各节点执行器说明

### start.executor.ts
直接透传输入，无业务逻辑，输出 `{ started: true }`。

### end.executor.ts
收集所有上游节点输出，作为工作流最终结果返回。

### ai-chat.executor.ts
调用 `AiService.call()`，参数来自节点 `data`（prompt、model、temperature、maxTokens）。使用 `ParameterResolver` 解析 prompt 中的 `{{nodeId.output.field}}` 模板变量。

### condition.executor.ts
与前端 `logic-nodes.ts` 逻辑完全一致，支持 equals/not_equals/contains/not_contains/greater_than/less_than 操作符，输出 `{ result: boolean, outputPort: 'true' | 'false' }`。

### data-process.executor.ts
与前端 `data-nodes.ts` 逻辑完全一致，支持 text_transform/data_map/array_operation/number_transform。

### text-output.executor.ts
解析模板变量后输出文本，无副作用。

---

## 7. DTO 设计

### ExecuteWorkflowDto

```typescript
// POST /api/execution/:workflowId/run 的请求体
// 目前无需额外参数，预留扩展（如传入初始变量）
export class ExecuteWorkflowDto {
  @IsObject()
  @IsOptional()
  initialVariables?: Record<string, unknown>;
}
```

### ExecutionResultDto

```typescript
// 执行结果响应（嵌套在 ApiResponseDto.data 中）
export class ExecutionResultDto {
  logId: string;
  status: 'success' | 'failed';
  finalOutput: Record<string, unknown> | null;
  nodeResults: NodeExecutionResult[];
  executionTimeMs: number;
  errorMessage?: string;
}
```

---

## 8. 接口设计

### POST `/api/execution/:workflowId/run` — 执行工作流

**认证**：需要 `JwtAuthGuard`

**业务逻辑**：
1. 查询工作流（归属校验，不属于当前用户抛 403）
2. 创建 `ExecutionLog`，status 设为 `running`
3. 调用 `WorkflowExecutor.execute(nodes, edges)`
4. 执行完成后更新 `ExecutionLog`（status、nodeResults、finalOutput、executionTimeMs）
5. 返回 `ExecutionResultDto`

**响应**：

```json
{
  "success": true,
  "data": {
    "logId": "uuid",
    "status": "success",
    "finalOutput": { "text": "AI 响应内容" },
    "nodeResults": [
      { "nodeId": "node-1", "success": true, "output": {...}, "executionTimeMs": 5 }
    ],
    "executionTimeMs": 1234
  },
  "message": "工作流执行成功"
}
```

---

### GET `/api/execution/:workflowId/logs` — 获取执行历史

**业务逻辑**：查询该工作流的执行日志列表（不含 nodeResults，减少传输量），按 createdAt 倒序

---

### GET `/api/execution/logs/:logId` — 获取单次执行详情

**业务逻辑**：返回完整执行日志（含 nodeResults）

---

## 9. 模块依赖

```
ExecutionModule
  ├── imports: TypeOrmModule.forFeature([ExecutionLog]), WorkflowsModule, AiModule
  ├── providers: ExecutionService, WorkflowExecutor
  ├── controllers: ExecutionController
  └── exports: -（不对外暴露）
```

---

## 10. 完成标准

- [ ] `POST /api/execution/:workflowId/run` 执行简单工作流（start → text-output → end）成功
- [ ] condition 节点分支路由正确（true 分支走 true，false 分支走 false）
- [ ] ai-chat 节点调用 AiService 成功
- [ ] 执行日志正确记录到数据库
- [ ] 存在循环依赖的工作流返回明确错误信息
- [ ] 编译无 TypeScript 错误
