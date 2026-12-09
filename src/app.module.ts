import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { RootModule } from './modules/root.module';
import { RedisModule } from './helpers/redis/redis.module';
import { TaskService } from './common/tasks/task.service';
import { ScheduleModule } from '@nestjs/schedule';
import { AdminGuard } from './common/guards/admin.guard';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { IpAccessGuard } from './common/guards/ip-access.guard';
import { SiteControlGuard } from './common/guards/site-control.guard';
import { TrafficMetricsInterceptor } from './common/interceptors/traffic-metrics.interceptor';
import expressStatusMonitor from 'express-status-monitor';
import { StatusMonitorMiddleware } from './common/middlewares/status-monitor.middleware';
import { CommonModule } from './common/common.module';
import { CqrsModule } from '@nestjs/cqrs';
import { GatewayModule } from './gateway.module';
import { ManagerModule } from './modules/manager/manager.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    CqrsModule,
    RootModule,
    RedisModule,
    CommonModule,
    GatewayModule,
    ManagerModule,
  ],
  providers: [
    TaskService,
    AdminGuard,
    {
      provide: APP_GUARD,
      useClass: SiteControlGuard,
    },
    {
      provide: APP_GUARD,
      useClass: IpAccessGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: TrafficMetricsInterceptor,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(StatusMonitorMiddleware).forRoutes('status');

    consumer
      .apply(
        expressStatusMonitor({
          path: '/',
          theme: '../../../../../src/common/middlewares/status-monitor.css',
        }),
      )
      .forRoutes('status');
  }
}
