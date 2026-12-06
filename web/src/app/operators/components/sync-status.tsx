import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { OperatorsData } from '../actions/get-operators-action';
import { useSaveOperators } from '../hooks/use-save-operators';
import { notifySaved, notifySaveFailed } from './notify-saved';

// Nodes whose badge list differs from this one, e.g. after a failed save or a node added later
export const SyncStatus = ({ data }: { data: OperatorsData }) => {
  const { mutate, isPending } = useSaveOperators();
  const pending = data.nodes.filter(({ isSynced }) => !isSynced);
  if (!pending.length) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Nodos sin la lista actual</CardTitle>
        <CardDescription>
          {pending.map(({ name }) => name).join(', ')} {pending.length === 1 ? 'valida' : 'validan'} otras credenciales.
          Sincroniza para enviarles esta lista; los nodos sin conexión la reciben al reconectar.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          variant="outline"
          disabled={isPending}
          onClick={() =>
            mutate(data.operators, { onSuccess: (result) => notifySaved(result, 'Lista enviada a los nodos'), onError: notifySaveFailed })
          }
        >
          {isPending ? 'Sincronizando...' : 'Sincronizar'}
        </Button>
      </CardContent>
    </Card>
  );
}
