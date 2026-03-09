# 模块文档：基础框架（Foundation）

## 1. 模块职责

基础框架模块不是一个业务模块，而是整个后端项目的骨架，负责：

- NestJS 应用初始化与全局配置
- 统一响应格式（所有接口返回结构一致）
- 全局异常捕获与格式化
- 数据库连接配置
- Swagger 文档自动生成
- 公共装饰器、Guard、拦截器

---

## 2. 目录结构

```
src/
├── main.ts                          # 应用入口，启动配置
├── app.module.ts                    # 根模块，注册所有子模块
├── common/
│   ├── dto/
│   │   └── api-response.dto.ts      # 统一响应 DTO（所有接口必须使用）
│   ├── decorators/
│   │   └── current-user.decorator.ts # 从请求中提取当前用户
│   ├── guards/
│   │   └── jwt-auth.guard.ts        # JWT 认证守卫
│   ├── filters/
│   │   └── http-exception.filter.ts # 全局异常过滤器
│   └── interceptors/
│       └── response.interceptor.ts  # 统一响应格式拦截器
└── config/
    ├── database.config.ts           # TypeORM 数据库配置
    └── app.config.ts                # 应用级配置（端口、JWT 等）
```

---

## 3. 核心文件设计

### 3.1 统一响应 DTO

**文件**：`src/common/dto/api-response.dto.ts`

所有 Controller 方法的返回值必须通过此 DTO 构造，禁止直接返回裸对象。

```typescript
export class ApiResponseDto<T> {
  success: boolean;
  data?: T;
  message: string;
  error?: string;

  static ok<T>(data: T, message = '操作成功'): ApiResponseDto<T> {
    return { success: true, data, message };
  }

  static fail(message: string, error?: string): ApiResponseDto<null> {
    return { success: false, data: null, message, error };
  }
}
```

**使用示例**：

```typescript
// Controller 中
return ApiResponseDto.ok(workflow, '工作流创建成功');
return ApiResponseDto.fail('工作流不存在', 'WORKFLOW_NOT_FOUND');
```

### 3.2 全局异常过滤器

**文件**：`src/common/filters/http-exception.filter.ts`

捕获所有未处理异常，统一格式化为 `ApiResponseDto.fail(...)` 结构返回，避免 NestJS 默认的异常格式泄露给前端。

处理范围：
- `HttpException`（含 NestJS 内置的 `NotFoundException`、`UnauthorizedException` 等）
- 未知异常（返回 500）

### 3.3 CurrentUser 装饰器

**文件**：`src/common/decorators/current-user.decorator.ts`

从 JWT 解析后注入到 `request.user` 的用户对象中提取当前用户，供 Controller 使用。

```typescript
// Controller 中使用
@Get('me')
@UseGuards(JwtAuthGuard)
getMe(@CurrentUser() user: User) {
  return ApiResponseDto.ok(user);
}
```

### 3.4 JwtAuthGuard

**文件**：`src/common/guards/jwt-auth.guard.ts`

继承 `AuthGuard('jwt')`，对需要认证的路由进行保护。未携带或 Token 无效时返回 401。

### 3.5 数据库配置

**文件**：`src/config/database.config.ts`

```typescript
// TypeORM 配置要点
{
  type: 'postgres',
  host: process.env.DATABASE_HOST,
  port: parseInt(process.env.DATABASE_PORT ?? '5432'),
  database: process.env.DATABASE_NAME,
  username: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  synchronize: true,   // 开发环境开启，自动同步实体到数据库
  logging: process.env.NODE_ENV === 'development',
}
```

### 3.6 main.ts 启动配置

```typescript
// 关键配置项
app.setGlobalPrefix('api');                    // 所有路由前缀 /api
app.useGlobalFilters(new HttpExceptionFilter()); // 全局异常过滤
app.useGlobalPipes(new ValidationPipe({         // 全局 DTO 校验
  whitelist: true,       // 自动剥离未声明字段
  forbidNonWhitelisted: true,
  transform: true,
}));
// Swagger 配置
const config = new DocumentBuilder()
  .setTitle('FlowGen API')
  .setVersion('1.0')
  .addBearerAuth()
  .build();
```

---

## 4. 环境变量

| 变量名 | 必填 | 说明 | 示例 |
|--------|------|------|------|
| `DATABASE_HOST` | 是 | 数据库主机 | `localhost` |
| `DATABASE_PORT` | 否 | 数据库端口，默认 5432 | `5432` |
| `DATABASE_NAME` | 是 | 数据库名 | `flowgen` |
| `DATABASE_USER` | 是 | 数据库用户名 | `postgres` |
| `DATABASE_PASSWORD` | 是 | 数据库密码 | `password` |
| `JWT_SECRET` | 是 | JWT 签名密钥 | `your-secret` |
| `JWT_EXPIRES_IN` | 否 | Token 有效期，默认 7d | `7d` |
| `PORT` | 否 | 服务端口，默认 3000 | `3000` |
| `NODE_ENV` | 否 | 运行环境 | `development` |

---

## 5. 依赖关系

基础框架模块被所有业务模块依赖，自身不依赖任何业务模块。

```
auth / workflows / execution / ai
         ↓
      common（ApiResponseDto、Guards、Decorators）
         ↓
      config（database、app）
```

---

## 6. 完成标准

- [ ] `npm run build` 编译通过，无 TypeScript 错误
- [ ] 访问 `GET /api` 返回 404（格式为 `ApiResponseDto.fail`）
- [ ] 访问 `GET /api-docs` 可看到 Swagger 文档页面
- [ ] 数据库连接成功，TypeORM 日志无报错
