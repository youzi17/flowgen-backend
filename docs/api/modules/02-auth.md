# 模块文档：认证模块（Auth）

## 1. 模块职责

Auth 模块负责用户身份认证，包含：

- 用户注册（邮箱 + 密码）
- 用户登录（返回 JWT Token）
- 获取当前登录用户信息
- User 实体定义（用户数据持久化）
- JWT 策略配置

Auth 模块同时承担 User 的存储职责（不单独拆 users 模块，因为用户逻辑简单）。

---

## 2. 目录结构

```
src/modules/auth/
├── auth.module.ts
├── auth.controller.ts
├── auth.service.ts
├── entities/
│   └── user.entity.ts
├── strategies/
│   └── jwt.strategy.ts
└── dto/
    ├── register.dto.ts
    ├── login.dto.ts
    └── auth-response.dto.ts
```

---

## 3. 实体设计

### User 实体

**文件**：`src/modules/auth/entities/user.entity.ts`

```typescript
@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column()
  passwordHash: string;          // bcrypt 哈希，禁止存明文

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

**数据库表**：`users`

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | uuid | PK | 主键 |
| email | varchar | UNIQUE, NOT NULL | 登录邮箱 |
| passwordHash | varchar | NOT NULL | bcrypt 哈希密码 |
| displayName | varchar | NULL | 显示名称 |
| createdAt | timestamp | NOT NULL | 创建时间 |
| updatedAt | timestamp | NOT NULL | 更新时间 |

---

## 4. DTO 设计

### RegisterDto

**文件**：`src/modules/auth/dto/register.dto.ts`

```typescript
export class RegisterDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsString()
  @IsOptional()
  displayName?: string;
}
```

### LoginDto

**文件**：`src/modules/auth/dto/login.dto.ts`

```typescript
export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  password: string;
}
```

### AuthResponseDto

**文件**：`src/modules/auth/dto/auth-response.dto.ts`

登录/注册成功后返回的数据结构（嵌套在 `ApiResponseDto.data` 中）：

```typescript
export class AuthResponseDto {
  token: string;       // JWT Token
  user: {
    id: string;
    email: string;
    displayName: string | null;
  };
}
```

---

## 5. 接口设计

### POST `/api/auth/register` — 注册

**请求体**：`RegisterDto`

**业务逻辑**：
1. 检查 email 是否已存在，存在则抛 `ConflictException`
2. bcrypt 哈希密码（saltRounds = 10）
3. 创建 User 记录
4. 签发 JWT，返回 `AuthResponseDto`

**响应**：

```json
{
  "success": true,
  "data": {
    "token": "eyJhbGci...",
    "user": { "id": "uuid", "email": "user@example.com", "displayName": null }
  },
  "message": "注册成功"
}
```

---

### POST `/api/auth/login` — 登录

**请求体**：`LoginDto`

**业务逻辑**：
1. 按 email 查找用户，不存在则抛 `UnauthorizedException`
2. bcrypt 比对密码，不匹配则抛 `UnauthorizedException`
3. 签发 JWT，返回 `AuthResponseDto`

**响应**：同注册

---

### GET `/api/auth/me` — 获取当前用户

**认证**：需要 `JwtAuthGuard`

**业务逻辑**：从 `@CurrentUser()` 装饰器获取用户，直接返回（不查数据库）

**响应**：

```json
{
  "success": true,
  "data": { "id": "uuid", "email": "user@example.com", "displayName": "梅梅" },
  "message": "操作成功"
}
```

---

## 6. JWT 策略

**文件**：`src/modules/auth/strategies/jwt.strategy.ts`

- 从 `Authorization: Bearer <token>` 提取 Token
- 验证签名和有效期
- 将 payload（`{ sub: userId, email }`）注入 `request.user`

**JWT Payload 结构**：

```typescript
interface JwtPayload {
  sub: string;    // userId
  email: string;
  iat: number;    // 签发时间
  exp: number;    // 过期时间
}
```

---

## 7. 模块依赖

```
AuthModule
  ├── imports: TypeOrmModule.forFeature([User]), JwtModule, PassportModule
  ├── providers: AuthService, JwtStrategy
  ├── controllers: AuthController
  └── exports: AuthService（供其他模块查询用户）
```

---

## 8. 安全要点

- 密码必须 bcrypt 哈希，saltRounds = 10
- 登录失败统一返回"邮箱或密码错误"，不区分"用户不存在"和"密码错误"（防枚举）
- JWT Secret 必须从环境变量读取，禁止硬编码
- `passwordHash` 字段禁止出现在任何响应 DTO 中

---

## 9. 完成标准

- [ ] `POST /api/auth/register` 注册成功返回 token
- [ ] `POST /api/auth/login` 登录成功返回 token
- [ ] `GET /api/auth/me` 携带有效 token 返回用户信息
- [ ] `GET /api/auth/me` 不携带 token 返回 401
- [ ] 重复邮箱注册返回 409
- [ ] 编译无 TypeScript 错误
