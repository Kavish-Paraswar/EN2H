import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ApiErrorResponse } from '../interfaces/api-response.interface';

/**
 * Global HTTP exception filter.
 * Catches all exceptions — both HttpExceptions thrown by NestJS/application code
 * and Prisma-specific errors — and transforms them into the standard error envelope.
 *
 * This is the single source of truth for error response formatting.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { statusCode, message, error } = this.resolveException(exception);

    // Log server errors as errors, client errors as warnings
    if (statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `[${request.method}] ${request.url} — ${statusCode}: ${message}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else {
      this.logger.warn(
        `[${request.method}] ${request.url} — ${statusCode}: ${message}`,
      );
    }

    const body: ApiErrorResponse = {
      success: false,
      message,
      error,
      statusCode,
      timestamp: new Date().toISOString(),
      path: request.url,
    };

    response.status(statusCode).json(body);
  }

  private resolveException(exception: unknown): {
    statusCode: number;
    message: string;
    error: string;
  } {
    // NestJS HttpException (includes class-validator errors)
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();

      if (typeof res === 'string') {
        return { statusCode: status, message: res, error: exception.name };
      }

      if (typeof res === 'object' && res !== null) {
        const resObj = res as Record<string, unknown>;
        const message = Array.isArray(resObj['message'])
          ? (resObj['message'] as string[]).join('; ')
          : String(resObj['message'] ?? exception.message);
        return {
          statusCode: status,
          message,
          error: String(resObj['error'] ?? exception.name),
        };
      }
    }

    // Prisma: unique constraint violation
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        return {
          statusCode: HttpStatus.CONFLICT,
          message: 'A record with the provided details already exists.',
          error: 'CONFLICT',
        };
      }
      if (exception.code === 'P2025') {
        return {
          statusCode: HttpStatus.NOT_FOUND,
          message: 'The requested record was not found.',
          error: 'NOT_FOUND',
        };
      }
    }

    // Fallback: unhandled exceptions
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'An unexpected error occurred. Please try again later.',
      error: 'INTERNAL_SERVER_ERROR',
    };
  }
}
