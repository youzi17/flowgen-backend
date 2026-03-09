import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ApiResponseDto } from '../../common/dto/api-response.dto';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { AuthenticatedUser } from './strategies/jwt.strategy';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: '用户注册', description: '使用邮箱和密码注册新用户，返回 JWT 令牌' })
  @ApiResponse({ status: 201, description: '注册成功' })
  @ApiResponse({ status: 400, description: '参数校验失败' })
  @ApiResponse({ status: 409, description: '邮箱已被注册' })
  register(@Body() dto: RegisterDto): Promise<ApiResponseDto<AuthResponseDto>> {
    return this.authService.register(dto);
  }

  // 登录接口限流：每分钟最多 5 次，防止暴力破解
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('login')
  @ApiOperation({ summary: '用户登录', description: '使用邮箱和密码登录，返回 JWT 令牌（限流：5 次/分钟）' })
  @ApiResponse({ status: 200, description: '登录成功' })
  @ApiResponse({ status: 400, description: '参数校验失败' })
  @ApiResponse({ status: 401, description: '邮箱或密码错误' })
  @ApiResponse({ status: 429, description: '请求过于频繁' })
  login(@Body() dto: LoginDto): Promise<ApiResponseDto<AuthResponseDto>> {
    return this.authService.login(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取当前用户信息', description: '根据 JWT 令牌返回当前登录用户的基本信息' })
  @ApiResponse({ status: 200, description: '当前用户信息' })
  @ApiResponse({ status: 401, description: '未认证或令牌过期' })
  getMe(@CurrentUser() user: AuthenticatedUser): ApiResponseDto<AuthenticatedUser> {
    return ApiResponseDto.ok(user);
  }
}
