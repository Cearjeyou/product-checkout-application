import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ConflictException,
  HttpException,
  HttpExceptionOptions,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import type { Request } from 'express';
import { DomainError } from '../../domain/domain-error';
import { DomainErrorKind } from '../../domain/domain-error-kind';

type HttpExceptionClass = new (
  message: string,
  options: HttpExceptionOptions,
) => HttpException;

const EXCEPTION_BY_KIND: Record<DomainErrorKind, HttpExceptionClass> = {
  [DomainErrorKind.NotFound]: NotFoundException,
  [DomainErrorKind.Conflict]: ConflictException,
  [DomainErrorKind.Invalid]: BadRequestException,
  [DomainErrorKind.Unprocessable]: UnprocessableEntityException,
  [DomainErrorKind.Unavailable]: ServiceUnavailableException,
};

@Catch()
export class GlobalExceptionFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    super.catch(this.toHttpException(exception, host), host);
  }

  private toHttpException(
    exception: unknown,
    host: ArgumentsHost,
  ): HttpException {
    if (exception instanceof HttpException) {
      return exception;
    }

    if (exception instanceof DomainError) {
      return new EXCEPTION_BY_KIND[exception.kind](exception.message, {
        cause: exception,
        errorCode: exception.code,
      });
    }

    this.logUnexpected(exception, host);

    return new InternalServerErrorException('Internal server error', {
      cause: exception,
    });
  }

  private logUnexpected(exception: unknown, host: ArgumentsHost): void {
    const request = host.switchToHttp().getRequest<Request>();
    const detail =
      exception instanceof Error ? exception.stack : String(exception);

    this.logger.error(`${request.method} ${request.path}`, detail);
  }
}
