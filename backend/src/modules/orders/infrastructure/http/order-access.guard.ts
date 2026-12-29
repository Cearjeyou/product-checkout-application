import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { OrderAccessToken } from './order-access-token';

const BEARER = /^Bearer ([\w-]+)$/i;

@Injectable()
export class OrderAccessGuard implements CanActivate {
  constructor(private readonly accessToken: OrderAccessToken) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<Request<{ orderReference: string }>>();
    const [, token = ''] =
      BEARER.exec(request.get('Authorization') ?? '') ?? [];

    if (!this.accessToken.matches(request.params.orderReference, token)) {
      throw new UnauthorizedException('The access token is not valid');
    }

    return true;
  }
}
