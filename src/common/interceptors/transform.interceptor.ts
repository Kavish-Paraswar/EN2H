import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiResponse } from '../interfaces/api-response.interface';

/**
 * TransformInterceptor wraps every successful controller response
 * in the standard API envelope: { success, message, data, timestamp }.
 *
 * Controllers can return either a plain value or an object with
 * { message, data } to customise the message string.
 */
@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, ApiResponse<T>>
{
  intercept(
    _context: ExecutionContext,
    next: CallHandler,
  ): Observable<ApiResponse<T>> {
    return next.handle().pipe(
      map((value: unknown) => {
        // Allow controllers to provide a custom message
        if (
          value !== null &&
          typeof value === 'object' &&
          '__message' in (value as object)
        ) {
          const { __message, ...data } = value as {
            __message: string;
            [key: string]: unknown;
          };
          return {
            success: true,
            message: __message as string,
            data: data as T,
            timestamp: new Date().toISOString(),
          };
        }

        return {
          success: true,
          message: 'Operation successful',
          data: value as T,
          timestamp: new Date().toISOString(),
        };
      }),
    );
  }
}
