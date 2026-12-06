import { describe, expect, it } from 'vitest';
import { createOperatorSchema } from '@/app/operators/schemas/operator-schema';
import type { Operator } from '@/interfaces/operator';

const operators: Operator[] = [{ uid: '04CAFC42C01C90', name: 'Ana', addedAt: 100 }];
const rackTags = ['69404E06'];

const errors = (input: object, editingUid?: string) =>
  createOperatorSchema(operators, rackTags, editingUid).safeParse(input).error?.issues.map(({ message }) => message) ?? [];

describe('createOperatorSchema', () => {
  it('accepts a new operator', () => {
    expect(errors({ name: 'Luis', uid: '04260A42C01C95' })).toEqual([]);
  });

  it('requires a name', () => {
    expect(errors({ name: '  ', uid: '04260A42C01C95' })).toEqual(['Ingresa el nombre del operador']);
  });

  it('rejects a badge that already belongs to an operator, except when renaming it', () => {
    expect(errors({ name: 'Otra', uid: '04CAFC42C01C90' })).toEqual(['Esa credencial ya es de otro operador']);
    expect(errors({ name: 'Ana María', uid: '04CAFC42C01C90' }, '04CAFC42C01C90')).toEqual([]);
  });

  it('rejects a rack tag and malformed UIDs', () => {
    expect(errors({ name: 'Luis', uid: '69404E06' })).toEqual(['Ese UID es el tag de un rack']);
    expect(errors({ name: 'Luis', uid: '1234' })).toHaveLength(1);
  });
});
