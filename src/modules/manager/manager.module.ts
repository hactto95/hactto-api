import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { ManagerController } from './presentation/manager.controller';
import { SiteStatusController } from './presentation/site-status.controller';
import { CommonModule } from '../../common/common.module';
import { UserModule } from '../user/user.module';
import { GatewayModule } from '../../gateway.module';
import { AdminOverviewService } from './application/admin-overview.service';
import { AdminUsersService } from './application/admin-users.service';
import { AdminTrafficService } from './application/admin-traffic.service';
import { AdminSystemHealthService } from './application/admin-system-health.service';
import { AdminSiteControlService } from './application/admin-site-control.service';

@Module({
  imports: [CommonModule, UserModule, GatewayModule, CqrsModule],
  controllers: [ManagerController, SiteStatusController],
  providers: [
    AdminOverviewService,
    AdminUsersService,
    AdminTrafficService,
    AdminSystemHealthService,
    AdminSiteControlService,
  ],
  exports: [AdminTrafficService, AdminSiteControlService],
})
export class ManagerModule {}
