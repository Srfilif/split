import { Injectable } from '@nestjs/common';
import type { PipeTransform } from '@nestjs/common';
import { zodIssuesToDetails } from '@split/contracts';
import type { ZodIssuesLike } from '@split/contracts';
import { ValidationException } from './api-exceptions.js';

interface ParsableSchema {
    safeParse(data: unknown): { success: true; data: unknown } | { success: false; error: ZodIssuesLike };
}

/** Valida body/params con un esquema Zod; falla con 400 + details campo a campo. */
@Injectable()
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
    private readonly schema: ParsableSchema;

    public constructor(schema: ParsableSchema) {
        this.schema = schema;
    }

    public transform(value: unknown): T {
        const parsed = this.schema.safeParse(value);
        if (!parsed.success) {
            throw new ValidationException(zodIssuesToDetails(parsed.error));
        }
        return parsed.data as T;
    }
}
