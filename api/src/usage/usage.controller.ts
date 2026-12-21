import { Controller, Get, Query } from '@nestjs/common';
import { UsageQueryDto } from './dto/usage-query.dto';
import { UsageService } from './usage.service';

@Controller()
export class UsageController {
  constructor(private readonly usage: UsageService) {}

  @Get('health')
  health() {
    return { status: 'ok' };
  }

  @Get('services')
  services() {
    return this.usage.listServices();
  }

  @Get('usage')
  list(@Query() query: UsageQueryDto) {
    return this.usage.getUsage(query);
  }

  @Get('summary')
  summary(@Query() query: UsageQueryDto) {
    return this.usage.getSummary(query);
  }

  @Get('data-quality')
  dataQuality() {
    return this.usage.getDataQuality();
  }
}
