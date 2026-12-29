import type { HttpModuleOptions } from '@nestjs/axios';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../../../../config/env.schema';

export function createPaymentGatewayHttpOptions(
  config: ConfigService<Env, true>,
): HttpModuleOptions {
  const privateKey = config.get('PAYMENT_GATEWAY_PRIVATE_KEY', { infer: true });

  return {
    baseURL: config.get('PAYMENT_GATEWAY_BASE_URL', { infer: true }),
    headers: { Authorization: `Bearer ${privateKey}` },
    maxRedirects: 0,
    validateStatus: () => true,
  };
}
