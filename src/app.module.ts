import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { AuthModule } from './modules/auth/auth.module';
import { ExecutionModule } from './modules/execution/execution.module';
import { WorkflowsModule } from './modules/workflows/workflows.module';
import { getDatabaseConfig } from './config/database.config';

@Module({
  imports: [
    TypeOrmModule.forRoot(getDatabaseConfig()),
    // 全局限流：每分钟最多 60 次请求
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 60 }]),
    // 进程内事件总线，用于执行引擎 → SSE 推送
    EventEmitterModule.forRoot(),
    AuthModule,
    WorkflowsModule,
    ExecutionModule,
  ],
  providers: [
    // 全局启用限流守卫
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
