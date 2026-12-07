import { BadRequestException, PipeTransform } from '@nestjs/common';
import { z } from 'zod';

/** Valida body/query com Zod e devolve 400 com mensagens legíveis. */
export class ZodPipe<T extends z.ZodType> implements PipeTransform {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.infer<T> {
    const r = this.schema.safeParse(value);
    if (!r.success) {
      throw new BadRequestException({
        message: r.error.issues.map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message)).join('; '),
        issues: r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return r.data;
  }
}

export const zPage = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
};

/** Query string "true"/"false" → boolean. */
export const zBoolQuery = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true')
  .optional();
