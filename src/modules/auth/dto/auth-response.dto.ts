import { ApiProperty } from '@nestjs/swagger';

/** 认证用户信息 */
class AuthUserDto {
  @ApiProperty({ description: '用户 ID（UUID）' })
  id: string;

  @ApiProperty({ description: '用户邮箱' })
  email: string;

  @ApiProperty({ description: '用户显示名称', nullable: true })
  displayName: string | null;
}

export class AuthResponseDto {
  @ApiProperty({ description: 'JWT 访问令牌' })
  token: string;

  @ApiProperty({ description: '用户信息', type: AuthUserDto })
  user: AuthUserDto;
}
