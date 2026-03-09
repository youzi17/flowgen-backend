import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ApiResponseDto } from '../../common/dto/api-response.dto';
import {
  MSG_WORKFLOW_CREATED,
  MSG_WORKFLOW_DELETED,
  MSG_WORKFLOW_DUPLICATED,
  MSG_WORKFLOW_IMPORTED,
  MSG_WORKFLOW_UPDATED,
} from '../../common/constants/messages';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { CreateWorkflowDto } from './dto/create-workflow.dto';
import { UpdateWorkflowDto } from './dto/update-workflow.dto';
import { ImportWorkflowDto } from './dto/import-workflow.dto';
import {
  WorkflowDetailDto,
  WorkflowExportDto,
  WorkflowListItemDto,
} from './dto/workflow-response.dto';
import { WorkflowsService } from './workflows.service';

/**
 * 工作流控制器
 * 提供工作流的 CRUD、复制、导入导出等 REST API
 */
@ApiTags('workflows')
@ApiBearerAuth()
@Controller('workflows')
@UseGuards(JwtAuthGuard)
export class WorkflowsController {
  constructor(private readonly workflowsService: WorkflowsService) {}

  /** 获取当前用户的工作流列表 */
  @Get()
  @ApiOperation({ summary: '获取工作流列表', description: '返回当前用户的所有工作流（不含节点/边数据）' })
  @ApiResponse({ status: 200, description: '工作流列表' })
  @ApiResponse({ status: 401, description: '未认证' })
  async list(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApiResponseDto<WorkflowListItemDto[]>> {
    const workflows = await this.workflowsService.listByUser(user.id);
    const items = workflows.map((workflow) => ({
      id: workflow.id,
      name: workflow.name,
      description: workflow.description ?? null,
      version: workflow.version,
      createdAt: workflow.createdAt,
      updatedAt: workflow.updatedAt,
    }));
    return ApiResponseDto.ok(items);
  }

  /** 创建工作流 */
  @Post()
  @ApiOperation({ summary: '创建工作流', description: '创建一个新的工作流，可选传入初始节点和边' })
  @ApiResponse({ status: 201, description: '创建成功' })
  @ApiResponse({ status: 400, description: '参数校验失败' })
  @ApiResponse({ status: 401, description: '未认证' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateWorkflowDto,
  ): Promise<ApiResponseDto<WorkflowDetailDto>> {
    const workflow = await this.workflowsService.create(user.id, dto);
    return ApiResponseDto.ok(workflow, MSG_WORKFLOW_CREATED);
  }

  /** 获取工作流详情 */
  @Get(':id')
  @ApiOperation({ summary: '获取工作流详情', description: '返回工作流完整数据，包含节点和边' })
  @ApiParam({ name: 'id', description: '工作流 ID（UUID）' })
  @ApiResponse({ status: 200, description: '工作流详情' })
  @ApiResponse({ status: 401, description: '未认证' })
  @ApiResponse({ status: 404, description: '工作流不存在' })
  async detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiResponseDto<WorkflowDetailDto>> {
    const workflow = await this.workflowsService.getById(user.id, id);
    return ApiResponseDto.ok(workflow);
  }

  /** 更新工作流 */
  @Put(':id')
  @ApiOperation({ summary: '更新工作流', description: '部分更新工作流，仅更新传入的字段，版本号自增' })
  @ApiParam({ name: 'id', description: '工作流 ID（UUID）' })
  @ApiResponse({ status: 200, description: '更新成功' })
  @ApiResponse({ status: 400, description: '参数校验失败' })
  @ApiResponse({ status: 401, description: '未认证' })
  @ApiResponse({ status: 404, description: '工作流不存在' })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWorkflowDto,
  ): Promise<ApiResponseDto<WorkflowDetailDto>> {
    const workflow = await this.workflowsService.update(user.id, id, dto);
    return ApiResponseDto.ok(workflow, MSG_WORKFLOW_UPDATED);
  }

  /** 删除工作流 */
  @Delete(':id')
  @ApiOperation({ summary: '删除工作流' })
  @ApiParam({ name: 'id', description: '工作流 ID（UUID）' })
  @ApiResponse({ status: 200, description: '删除成功' })
  @ApiResponse({ status: 401, description: '未认证' })
  @ApiResponse({ status: 404, description: '工作流不存在' })
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiResponseDto<null>> {
    await this.workflowsService.delete(user.id, id);
    return ApiResponseDto.ok(null, MSG_WORKFLOW_DELETED);
  }

  /** 复制工作流 */
  @Post(':id/duplicate')
  @ApiOperation({ summary: '复制工作流', description: '深拷贝指定工作流，名称自动追加 "(副本)" 后缀' })
  @ApiParam({ name: 'id', description: '源工作流 ID（UUID）' })
  @ApiResponse({ status: 201, description: '复制成功' })
  @ApiResponse({ status: 401, description: '未认证' })
  @ApiResponse({ status: 404, description: '源工作流不存在' })
  async duplicate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiResponseDto<WorkflowDetailDto>> {
    const workflow = await this.workflowsService.duplicate(user.id, id);
    return ApiResponseDto.ok(workflow, MSG_WORKFLOW_DUPLICATED);
  }

  /** 导出工作流 */
  @Get(':id/export')
  @ApiOperation({ summary: '导出工作流', description: '导出工作流为 JSON 格式，包含节点、边及元数据，可用于跨实例迁移' })
  @ApiParam({ name: 'id', description: '工作流 ID（UUID）' })
  @ApiResponse({ status: 200, description: '导出数据（JSON）' })
  @ApiResponse({ status: 401, description: '未认证' })
  @ApiResponse({ status: 404, description: '工作流不存在' })
  async export(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiResponseDto<WorkflowExportDto>> {
    const data = await this.workflowsService.export(user.id, id);
    return ApiResponseDto.ok(data);
  }

  /** 导入工作流 */
  @Post('import')
  @ApiOperation({ summary: '导入工作流', description: '从导出的 JSON 数据导入工作流，系统会重新生成 ID' })
  @ApiResponse({ status: 201, description: '导入成功' })
  @ApiResponse({ status: 400, description: '参数校验失败' })
  @ApiResponse({ status: 401, description: '未认证' })
  async import(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ImportWorkflowDto,
  ): Promise<ApiResponseDto<WorkflowDetailDto>> {
    const workflow = await this.workflowsService.import(user.id, dto);
    return ApiResponseDto.ok(workflow, MSG_WORKFLOW_IMPORTED);
  }
}
