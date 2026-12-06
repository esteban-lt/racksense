import { useState } from 'react';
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
import type { Operator } from '@/interfaces/operator';
import { operatorLabel, removeOperator } from '@/lib/operators';
import { useOperators } from '../hooks/use-operators';
import { useSaveOperators } from '../hooks/use-save-operators';
import { notifySaved, notifySaveFailed } from './notify-saved';

export const RemoveOperatorDialog = ({ operator }: { operator: Operator }) => {
  const [open, setOpen] = useState(false);
  const { data } = useOperators();
  const { mutate, isPending } = useSaveOperators();

  const remove = () =>
    mutate(removeOperator(data?.operators ?? [], operator.uid), {
      onSuccess: (result) => {
        notifySaved(result, 'Operador quitado');
        setOpen(false);
      },
      onError: notifySaveFailed,
    });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline">Quitar</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Quitar operador</DialogTitle>
          <DialogDescription>
            La credencial de {operatorLabel(operator, operator.uid)} dejará de confirmar cambios de estado en todos los
            nodos. Su actividad pasada se conserva.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancelar</DialogClose>
          <Button variant="destructive" disabled={isPending || !data} onClick={remove}>
            {isPending ? 'Quitando...' : 'Quitar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
