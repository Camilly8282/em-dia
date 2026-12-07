import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AdminSummaryModel } from '../models/admin-summary.model';
import { AuditModel } from '../models/audit.model';
import type { AuthUser } from '../models/auth.model';
import { ADMIN_AREA_PERMISSIONS } from '../models/permissions.catalog';
import { AuditView, PageView } from '../views/admin.view';
import { CurrentUser, RequireAnyPermission, RequirePermissions } from './auth.guard';
import { ZodPipe, zPage } from './zod.pipe';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data no formato AAAA-MM-DD');

const AuditQuery = z.object({
  userId: z.uuid().optional(),
  action: z.string().max(40).optional(),
  resourceType: z.string().max(40).optional(),
  from: date.optional(),
  to: date.optional(),
  ...zPage,
});

@ApiTags('admin')
@Controller('admin')
export class AdminAuditController {
  constructor(
    private readonly audit: AuditModel,
    private readonly summary: AdminSummaryModel,
  ) {}

  @Get('audit-logs')
  @RequirePermissions('audit.view')
  async list(@Query(new ZodPipe(AuditQuery)) q: z.infer<typeof AuditQuery>) {
    return PageView.render(await this.audit.list(q), q, AuditView.render);
  }

  @Get('summary')
  @RequireAnyPermission(...ADMIN_AREA_PERMISSIONS)
  async getSummary(@CurrentUser() me: AuthUser) {
    const s = await this.summary.get(me.permissions.includes('audit.view'));
    return { ...s, recentActivity: s.recentActivity.map(AuditView.render) };
  }
}
