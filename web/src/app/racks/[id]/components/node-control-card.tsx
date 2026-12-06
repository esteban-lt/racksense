import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import type { NodeControl } from '@/interfaces/node-control';
import type { RackStatus } from '@/interfaces/rack-summary';
import { formatDate } from '@/lib/utils';
import { isCalibrationInProgress } from '../../actions/get-node-control-action';
import { nodeCommandErrorMessage } from '../../actions/send-node-command-action';
import { useNodeControl } from '../../hooks/use-node-control';
import { useSendNodeCommand } from '../../hooks/use-send-node-command';

interface Props {
  nodeId: string;
  status: RackStatus;
  className?: string;
}

const calibrationLabel = (control: NodeControl | undefined) => {
  switch (control?.calibrationStatus) {
    case 'scheduled':
    case 'running':
      return 'Calibrando... mantén el rack quieto.';
    case 'failed':
      return 'La última calibración falló porque el rack se estaba moviendo. Inténtalo de nuevo.';
    case 'ok':
      return control.calibratedAt ? `Calibrado el ${formatDate(control.calibratedAt)}` : 'Calibrado';
    default:
      return control?.calibrated ? 'Calibrado' : 'Sin calibrar';
  }
}

export const NodeControlCard = ({ nodeId, status, className }: Props) => {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const { data: control } = useNodeControl(nodeId);
  const { mutate, isPending, isError, isSuccess, error, variables } = useSendNodeCommand(nodeId);

  const isOffline = status === 'offline';
  const isCalibrating = isCalibrationInProgress(control?.calibrationStatus);
  const buzzerEnabled = control?.buzzerEnabled ?? true;

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Control del nodo</CardTitle>
        <CardDescription>
          {isOffline ? 'El nodo está sin conexión; los comandos no están disponibles.' : 'Comandos enviados directamente al nodo.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-2">
          <p className="text-sm text-muted-foreground">
            Buzzer: {buzzerEnabled ? 'activado' : 'desactivado'}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={isOffline || isPending}
              onClick={() => mutate({ method: 'setBuzzer', enabled: !buzzerEnabled })}
            >
              {buzzerEnabled ? 'Desactivar buzzer' : 'Activar buzzer'}
            </Button>
            <Button
              variant="outline"
              disabled={isOffline || isPending || status !== 'alarm'}
              onClick={() => mutate({ method: 'silenceAlarm' })}
            >
              Silenciar alarma
            </Button>
          </div>
        </div>

        <div className="grid gap-2">
          <p className="text-sm text-muted-foreground">{calibrationLabel(control)}</p>
          <Dialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
            <DialogTrigger
              render={<Button variant="outline" className="w-fit" disabled={isOffline || isPending || isCalibrating} />}
            >
              Calibrar cero
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Calibrar cero</DialogTitle>
                <DialogDescription>
                  El nodo tomará la posición actual del rack como vertical (0°). Hazlo solo con el rack a plomo, el nodo
                  fijo y sin movimiento. Tarda unos 5 segundos.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>Cancelar</DialogClose>
                <Button
                  onClick={() => {
                    mutate({ method: 'calibrate' });
                    setIsConfirmOpen(false);
                  }}
                >
                  Calibrar
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {isError && <p className="text-sm text-destructive">{nodeCommandErrorMessage(error)}</p>}
        {isSuccess && variables?.method === 'silenceAlarm' && (
          <p className="text-sm text-muted-foreground">Alarma silenciada.</p>
        )}
      </CardContent>
    </Card>
  );
}
