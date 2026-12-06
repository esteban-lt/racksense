import * as z from 'zod';
import type { Operator } from '@/interfaces/operator';
import { MAX_OPERATOR_NAME_LENGTH } from '@/lib/operators';
import { RFID_UID_PATTERN } from '@/lib/rfid-uid';

// editingUid: the operator being renamed, whose UID can't change
export const createOperatorSchema = (operators: Operator[], rackTags: string[], editingUid?: string) =>
  z.object({
    name: z
      .string()
      .trim()
      .min(1, 'Ingresa el nombre del operador')
      .max(MAX_OPERATOR_NAME_LENGTH, `Hasta ${MAX_OPERATOR_NAME_LENGTH} caracteres`),
    uid: z
      .string()
      .regex(RFID_UID_PATTERN, 'Debe tener 8, 14 o 20 caracteres hexadecimales')
      .refine((uid) => uid === editingUid || !operators.some((operator) => operator.uid === uid), 'Esa credencial ya es de otro operador')
      .refine((uid) => !rackTags.includes(uid), 'Ese UID es el tag de un rack'),
  });

export type OperatorFormValues = z.infer<ReturnType<typeof createOperatorSchema>>;
