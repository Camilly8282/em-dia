import { Controller, Get, HttpException, HttpStatus } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { HealthModel } from '../models/health.model';
import { HealthView } from '../views/health.view';
import { Public } from './auth.guard';

/** Controller: recebe a requisição, chama a Model e devolve a View. */
@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthModel) {}

  @Get()
  async check() {
    const body = HealthView.render(await this.health.check());
    if (body.status !== 'ok') throw new HttpException(body, HttpStatus.SERVICE_UNAVAILABLE);
    return body;
  }
}
