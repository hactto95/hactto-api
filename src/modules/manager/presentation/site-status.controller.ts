import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminSiteControlService } from '../application/admin-site-control.service';

@ApiTags('- Site Status')
@Controller('site-status')
export class SiteStatusController {
  constructor(private readonly siteControlService: AdminSiteControlService) {}

  @ApiOperation({ summary: 'Get public site maintenance status' })
  @Get()
  async getPublicStatus() {
    const maintenance = await this.siteControlService.getMaintenance();
    return {
      maintenance,
    };
  }
}
