import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { compare, hash } from 'bcryptjs';
import { Repository } from 'typeorm';
import { ApiResponseDto } from '../../common/dto/api-response.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { User } from './entities/user.entity';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<ApiResponseDto<AuthResponseDto>> {
    const existing = await this.usersRepository.findOne({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException('邮箱已被注册');
    }

    const passwordHash = await hash(dto.password, 10);
    const user = this.usersRepository.create({
      email: dto.email,
      passwordHash,
      displayName: dto.displayName ?? null,
    });
    const saved = await this.usersRepository.save(user);
    const token = this.signToken(saved);

    return ApiResponseDto.ok(
      {
        token,
        user: {
          id: saved.id,
          email: saved.email,
          displayName: saved.displayName ?? null,
        },
      },
      '注册成功',
    );
  }

  async login(dto: LoginDto): Promise<ApiResponseDto<AuthResponseDto>> {
    const user = await this.usersRepository.findOne({ where: { email: dto.email } });
    if (!user) {
      throw new UnauthorizedException('邮箱或密码错误');
    }
    const match = await compare(dto.password, user.passwordHash);
    if (!match) {
      throw new UnauthorizedException('邮箱或密码错误');
    }

    const token = this.signToken(user);
    return ApiResponseDto.ok(
      {
        token,
        user: {
          id: user.id,
          email: user.email,
          displayName: user.displayName ?? null,
        },
      },
      '登录成功',
    );
  }

  private signToken(user: User): string {
    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      displayName: user.displayName ?? null,
    });
  }
}
