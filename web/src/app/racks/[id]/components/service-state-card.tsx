import { useState } from 'react';
import { useNow } from '@/hooks/use-now';
import { Badge } from '@/components/ui/badge';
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
} from '@/components/ui/dialog';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { NodeControl, ServiceState } from '@/interfaces/node-control';
import type { RackStatus } from '@/interfaces/rack-summary';
import {
  ASSIGN_WINDOW_SECONDS,
  isRecent,
  MAX_REASON_LENGTH,
  SERVICE_REQUEST_SECONDS,
  SERVICE_STATES,
  secondsLeft,
  serviceStateBadgeVariants,
  serviceStateLabels,
} from '@/lib/service-state';
import { nodeCommandErrorMessage } from '../../actions/send-node-command-action';
import { useLiveNodeControl } from '../../hooks/use-live-node-control';
import { useNodeControl } from '../../hooks/use-node-control';
import { useSendNodeCommand } from '../../hooks/use-send-node-command';

interface Props {
  nodeId: string;
  status: RackStatus;
}

// Phrased to complete "pedido desde ..."
const requestChannelPhrases: Record<string, string> = {
  web: 'la web',
  mobile: 'la app móvil',
  ble: 'Bluetooth',
  thingsboard: 'ThingsBoard',
};

const NODE_REPLY_GRACE_MS = 10_000;

const RequestMessage = ({ control, now }: { control: NodeControl; now: number }) => {
  const request = control.serviceRequest;
  if (!request) return null;

  const target = serviceStateLabels[request.to];
  if (request.status === 'waiting') {
    const secondsRemaining = secondsLeft(request.updatedAt, SERVICE_REQUEST_SECONDS, now);
    if (secondsRemaining > 0) {
      return (
        <p className="text-sm">
          Cambio a <strong>{target}</strong> pedido desde {requestChannelPhrases[request.channel] ?? request.channel}. Pasa una
          credencial de operador por el lector del nodo. Quedan {secondsRemaining} s.
        </p>
      );
    }
    // The node reports the result right when the window ends; without it, it probably lost its connection
    const windowEnd = request.updatedAt + SERVICE_REQUEST_SECONDS * 1000;
    if (now - windowEnd < NODE_REPLY_GRACE_MS) return <p className="text-sm">Esperando la respuesta del nodo...</p>;
    if (!isRecent(windowEnd, now)) return null;
    return (
      <p className="text-sm text-muted-foreground">
        El nodo no informó el resultado del cambio a {target}; puede que se haya desconectado.
      </p>
    );
  }

  if (!isRecent(request.updatedAt, now)) return null;
  if (request.status === 'applied') return <p className="text-sm text-muted-foreground">Cambio a {target} confirmado con credencial.</p>;
  if (request.status === 'expired') return <p className="text-sm text-destructive">El cambio a {target} expiró: nadie pasó una credencial válida.</p>;
  return <p className="text-sm text-muted-foreground">El cambio a {target} se canceló.</p>;
}

const AssignMessage = ({ control, now }: { control: NodeControl; now: number }) => {
  const { assignStatus, assignUpdatedAt } = control;

  if (assignStatus === 'waiting' && assignUpdatedAt) {
    const secondsRemaining = secondsLeft(assignUpdatedAt, ASSIGN_WINDOW_SECONDS, now);
    return (
      <p className="text-sm">
        {secondsRemaining > 0 ? `Acerca el tag del rack al lector del nodo. Quedan ${secondsRemaining} s.` : 'Esperando la respuesta del nodo...'}
      </p>
    );
  }

  if (!isRecent(assignUpdatedAt, now)) return null;
  if (assignStatus === 'done') return <p className="text-sm text-muted-foreground">Tag asignado al nodo.</p>;
  if (assignStatus === 'expired') return <p className="text-sm text-destructive">La ventana de asignación expiró sin leer un tag.</p>;
  return null;
}

export const ServiceStateCard = ({ nodeId, status }: Props) => {
  const now = useNow();
  const { data: control } = useNodeControl(nodeId);
  useLiveNodeControl(nodeId);
  const { mutate, isPending, isError, error } = useSendNodeCommand(nodeId);

  const [isChangeDialogOpen, setIsChangeDialogOpen] = useState(false);
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [target, setTarget] = useState<ServiceState | null>(null);
  const [reason, setReason] = useState('');

  const isOffline = status === 'offline';
  const currentState = control?.serviceState ?? 'operational';
  const request = control?.serviceRequest;
  // Once the window is over there is nothing left to cancel on the node
  const isWaiting = request?.status === 'waiting' && secondsLeft(request.updatedAt, SERVICE_REQUEST_SECONDS, now) > 0;
  const isAssigning = control?.assignStatus === 'waiting';
  const targetItems = SERVICE_STATES.filter((state) => state !== currentState).map((state) => ({
    value: state,
    label: serviceStateLabels[state],
  }));

  const openChangeDialog = () => {
    setTarget(null);
    setReason('');
    setIsChangeDialogOpen(true);
  };

  const requestChange = () => {
    if (!target) return;
    mutate({ method: 'requestServiceState', to: target, reason: reason.trim() }, { onSuccess: () => setIsChangeDialogOpen(false) });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Estado de servicio
          <Badge variant={serviceStateBadgeVariants[currentState]}>{serviceStateLabels[currentState]}</Badge>
        </CardTitle>
        <CardDescription>
          Cada cambio se confirma pasando una credencial de operador por el lector del nodo.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {control && <RequestMessage control={control} now={now} />}
        {control && <AssignMessage control={control} now={now} />}

        <div className="flex flex-wrap gap-2">
          {isWaiting ? (
            <Button variant="outline" disabled={isOffline || isPending} onClick={() => mutate({ method: 'cancelServiceRequest' })}>
              Cancelar cambio
            </Button>
          ) : (
            <Button variant="outline" disabled={isOffline || isPending || !control} onClick={openChangeDialog}>
              Cambiar estado
            </Button>
          )}
          <Button variant="outline" disabled={isOffline || isPending || isAssigning} onClick={() => setIsAssignDialogOpen(true)}>
            Asignar tag
          </Button>
        </div>

        {isOffline && <p className="text-sm text-muted-foreground">El nodo está sin conexión; los cambios no están disponibles.</p>}
        {isError && <p className="text-sm text-destructive">{nodeCommandErrorMessage(error)}</p>}

        <Dialog open={isChangeDialogOpen} onOpenChange={setIsChangeDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Cambiar estado de servicio</DialogTitle>
              <DialogDescription>
                El nodo esperará {SERVICE_REQUEST_SECONDS} segundos a que un operador pase su credencial. Sin credencial, el
                cambio no se aplica.
              </DialogDescription>
            </DialogHeader>
            <FieldGroup>
              <Field>
                <FieldLabel>Nuevo estado</FieldLabel>
                <Select items={targetItems} value={target} onValueChange={(value) => setTarget(value as ServiceState)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Elige un estado" />
                  </SelectTrigger>
                  <SelectContent>
                    {targetItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="service-reason">Motivo (opcional)</FieldLabel>
                <Input
                  id="service-reason"
                  value={reason}
                  maxLength={MAX_REASON_LENGTH}
                  placeholder="Ej. golpe de montacargas"
                  onChange={(event) => setReason(event.target.value)}
                />
                <FieldDescription>Hasta {MAX_REASON_LENGTH} caracteres.</FieldDescription>
              </Field>
            </FieldGroup>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>Cancelar</DialogClose>
              <Button disabled={!target || isPending} onClick={requestChange}>
                Pedir cambio
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Asignar tag del rack</DialogTitle>
              <DialogDescription>
                El nodo esperará {ASSIGN_WINDOW_SECONDS} segundos a que acerques el tag NFC del rack a su lector. Si el tag
                cambia, el nodo se recalibra: deja el rack quieto y a plomo.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>Cancelar</DialogClose>
              <Button
                disabled={isPending}
                onClick={() => {
                  mutate({ method: 'assignRack' });
                  setIsAssignDialogOpen(false);
                }}
              >
                Abrir ventana
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
