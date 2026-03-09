import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiModule } from '../ai/ai.module';
import { WorkflowsModule } from '../workflows/workflows.module';
import { ExecutionController } from './execution.controller';
import { ExecutionService } from './execution.service';
import { ExecutionLog } from './entities/execution-log.entity';
import { WorkflowExecutor } from './engine/workflow-executor';

@Module({
  imports: [TypeOrmModule.forFeature([ExecutionLog]), WorkflowsModule, AiModule],
  controllers: [ExecutionController],
  providers: [ExecutionService, WorkflowExecutor],
})
export class ExecutionModule {}
