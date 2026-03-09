import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { getAppConfig } from '../../../config/app.config';

export interface JwtPayload {
  sub: string;
  email: string;
  displayName?: string | null;
  iat: number;
  exp: number;
}

/** request.user 注入的类型，由 JwtStrategy.validate() 决定 */
export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string | null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getAppConfig().jwtSecret,
    });
  }

  validate(payload: JwtPayload): AuthenticatedUser {
    return { id: payload.sub, email: payload.email, displayName: payload.displayName ?? null };
  }
}
