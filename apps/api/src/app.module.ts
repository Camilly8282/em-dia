import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AdminAuditController } from './controllers/admin-audit.controller';
import { AlertsController } from './controllers/alerts.controller';
import { AdminClientsController } from './controllers/admin-clients.controller';
import { AdminRolesController } from './controllers/admin-roles.controller';
import { AdminUnitsController } from './controllers/admin-units.controller';
import { AdminUsersController } from './controllers/admin-users.controller';
import { AuthController } from './controllers/auth.controller';
import { AuthGuard } from './controllers/auth.guard';
import { DeliveriesController } from './controllers/deliveries.controller';
import { PanelController } from './controllers/panel.controller';
import { PasswordResetController } from './controllers/password-reset.controller';
import { ReportsController } from './controllers/reports.controller';
import { HealthController } from './controllers/health.controller';
import { ObligationTypesController } from './controllers/obligation-types.controller';
import { AdminSummaryModel } from './models/admin-summary.model';
import { AlertsModel } from './models/alerts.model';
import { MailerService } from './models/mailer.service';
import { AuditModel } from './models/audit.model';
import { AuthModel } from './models/auth.model';
import { ClientsModel } from './models/clients.model';
import { DatabaseModule } from './models/database.module';
import { DeliveriesModel } from './models/deliveries.model';
import { PanelModel } from './models/panel.model';
import { PasswordResetModel } from './models/password-reset.model';
import { ReportsModel } from './models/reports.model';
import { HealthModel } from './models/health.model';
import { ObligationTypesModel } from './models/obligation-types.model';
import { RolesModel } from './models/roles.model';
import { UnitsModel } from './models/units.model';
import { UsersModel } from './models/users.model';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] }),
    DatabaseModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_SECRET');
        if (!secret || secret.length < 32) throw new Error('Defina JWT_SECRET (mínimo 32 caracteres) no .env');
        return { secret };
      },
    }),
  ],
  controllers: [
    HealthController,
    AuthController,
    AdminUsersController,
    AdminUnitsController,
    AdminClientsController,
    AdminRolesController,
    AdminAuditController,
    ObligationTypesController,
    PanelController,
    DeliveriesController,
    AlertsController,
    ReportsController,
    PasswordResetController,
  ],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    HealthModel,
    AuthModel,
    AuditModel,
    UsersModel,
    UnitsModel,
    ClientsModel,
    RolesModel,
    ObligationTypesModel,
    AdminSummaryModel,
    DeliveriesModel,
    PanelModel,
    MailerService,
    AlertsModel,
    ReportsModel,
    PasswordResetModel,
  ],
})
export class AppModule {}
