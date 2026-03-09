import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MSG_OK } from '../constants/messages';

export class ApiResponseDto<T> {
  @ApiProperty({ description: '请求是否成功' })
  success: boolean;

  @ApiPropertyOptional({ description: '响应数据' })
  data?: T;

  @ApiProperty({ description: '提示信息' })
  message: string;

  @ApiPropertyOptional({ description: '错误详情（仅失败时存在）' })
  error?: string;

  static ok<T>(data: T, message = MSG_OK): ApiResponseDto<T> {
    return { success: true, data, message };
  }

  static fail(message: string, error?: string): ApiResponseDto<null> {
    return { success: false, data: null, message, error };
  }
}
