import { toast } from 'sonner';
import type { BatchResult } from '@/lib/run-in-batches';

export const notifySaved = (result: BatchResult, message: string) => {
  if (result.failed) {
    toast.warning(`${message}, pero ${result.failed} de ${result.done + result.failed} nodos no se actualizaron. Usa "Sincronizar".`);
  } else {
    toast.success(message);
  }
};

export const notifySaveFailed = () => toast.error('No se pudo guardar en ningún nodo. Revisa la conexión e inténtalo de nuevo.');
