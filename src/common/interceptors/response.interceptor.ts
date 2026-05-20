import {
  Injectable,
  CallHandler,
  NestInterceptor,
  ExecutionContext,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const statusCode = context
      .switchToHttp()
      .getResponse<Record<string, unknown>>().statusCode;

    return next.handle().pipe(
      map((data: Record<string, unknown>) => ({
        success: true,
        data,
        statusCode,
      })),
    );
  }
}
