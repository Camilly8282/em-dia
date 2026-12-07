import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthController } from './controllers/health.controller';
import { DatabaseModule } from './models/database.module';
import { HealthModel } from './models/health.model';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] }), DatabaseModule],
  controllers: [HealthController],
  providers: [HealthModel],
})
export class AppModule {}
