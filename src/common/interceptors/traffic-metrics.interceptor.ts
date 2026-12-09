import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AdminTrafficService } from '../../modules/manager/application/admin-traffic.service';

@Injectable()
export class TrafficMetricsInterceptor implements NestInterceptor {
  constructor(private readonly trafficService: AdminTrafficService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const start = Date.now();
    const response = context
      .switchToHttp()
      .getResponse<{ statusCode?: number }>();

    return next.handle().pipe(
      tap({
        next: () => {
          const status = response?.statusCode ?? 200;
          this.trafficService.recordRequest(status, Date.now() - start);
        },
        error: (err: unknown) => {
          const status = err instanceof HttpException ? err.getStatus() : 500;
          this.trafficService.recordRequest(status, Date.now() - start);
        },
      }),
    );
  }
}
