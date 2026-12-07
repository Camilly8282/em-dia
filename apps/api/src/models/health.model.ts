import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';

export interface HealthState {
  database: boolean;
  checkedAt: Date;
}

/** Model: consulta o estado real da infraestrutura. Sem formatação de resposta. */
@Injectable()
export class HealthModel {
  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthState> {
    let database = true;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      database = false;
    }
    return { database, checkedAt: new Date() };
  }
}
