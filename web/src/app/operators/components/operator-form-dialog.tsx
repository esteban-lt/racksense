import { useState, type ReactElement } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { Operator } from '@/interfaces/operator';
import { MAX_OPERATORS, MAX_OPERATOR_NAME_LENGTH, upsertOperator } from '@/lib/operators';
import { normalizeRfidUid } from '@/lib/rfid-uid';
import { useRacks } from '@/app/racks/hooks/use-racks';
import { useOperators } from '../hooks/use-operators';
import { useSaveOperators } from '../hooks/use-save-operators';
import { createOperatorSchema, type OperatorFormValues } from '../schemas/operator-schema';
import { notifySaved, notifySaveFailed } from './notify-saved';

interface Props {
  trigger: ReactElement;
  // Set to rename an operator; its badge can't change
  operator?: Operator;
  // Badge read by a node, e.g. from a denied access
  defaultUid?: string;
}

interface FormProps {
  operator?: Operator;
  defaultUid?: string;
  onSaved: () => void;
}

const OperatorForm = ({ operator, defaultUid, onSaved }: FormProps) => {
  const { data } = useOperators();
  const { data: racks = [] } = useRacks();
  const { mutate, isPending } = useSaveOperators();
  const operators = data?.operators ?? [];
  const rackTags = racks.flatMap(({ rack }) => rack.rfidUid ?? []);
  const isFull = !operator && operators.length >= MAX_OPERATORS;

  const form = useForm<OperatorFormValues>({
    resolver: zodResolver(createOperatorSchema(operators, rackTags, operator?.uid)),
    defaultValues: { name: operator?.name ?? '', uid: operator?.uid ?? normalizeRfidUid(defaultUid ?? '') },
    mode: 'onChange',
  });

  const save = (values: OperatorFormValues) =>
    mutate(upsertOperator(operators, values), {
      onSuccess: (result) => {
        notifySaved(result, operator ? 'Operador actualizado' : 'Operador agregado');
        onSaved();
      },
      onError: notifySaveFailed,
    });

  return (
    <form onSubmit={form.handleSubmit(save)} className="grid gap-4">
      <FieldGroup>
        <Controller
          name="name"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="operator-name">Nombre</FieldLabel>
              <Input
                {...field}
                id="operator-name"
                placeholder="Ej. Juan Pérez"
                maxLength={MAX_OPERATOR_NAME_LENGTH}
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Controller
          name="uid"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="operator-uid">Credencial (UID)</FieldLabel>
              <Input
                {...field}
                id="operator-uid"
                placeholder="Ej. 04CAFC42C01C90"
                className="font-mono"
                disabled={!!operator}
                onChange={(event) => field.onChange(normalizeRfidUid(event.target.value))}
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              {!operator && (
                <FieldDescription>
                  Pasa la credencial por un nodo: aparecerá como acceso denegado en la actividad RFID del rack.
                </FieldDescription>
              )}
            </Field>
          )}
        />
        {isFull && <p className="text-sm text-destructive">Ya hay {MAX_OPERATORS} operadores, el máximo que caben en el nodo.</p>}
      </FieldGroup>
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>Cancelar</DialogClose>
        <Button type="submit" disabled={!form.formState.isValid || isPending || isFull || !data}>
          {isPending ? 'Guardando...' : 'Guardar'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export const OperatorFormDialog = ({ trigger, operator, defaultUid }: Props) => {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{operator ? 'Editar operador' : 'Agregar operador'}</DialogTitle>
          <DialogDescription>
            La credencial se envía a todos los nodos y sirve para confirmar los cambios de estado, también sin conexión.
          </DialogDescription>
        </DialogHeader>
        {open && <OperatorForm operator={operator} defaultUid={defaultUid} onSaved={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}
