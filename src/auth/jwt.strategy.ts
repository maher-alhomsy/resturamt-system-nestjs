import { ConfigService } from '@nestjs/config';
import { Injectable, UnauthorizedException } from '@nestjs/common';

import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(readonly configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: configService.get<string>('JWT_SECRET') as string, // ✅ read from env
      ignoreExpiration: false,
    });
  }

  validate(payload: { id: string; email: string; role: string }) {
    if (!payload) throw new UnauthorizedException();

    return {
      id: payload.id,
      role: payload.role,
      email: payload.email,
    };
  }
}
