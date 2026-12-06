import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Operator } from '@/interfaces/operator';
import type { RackSummary } from '@/interfaces/rack-summary';
import { findRackTagConflicts } from '@/lib/operators';

interface Props {
  operators: Operator[];
  racks: RackSummary[];
}

export const RackTagConflicts = ({ operators, racks }: Props) => {
  const conflicts = findRackTagConflicts(operators, racks);
  if (!conflicts.length) return null;

  return (
    <Card className="border-destructive">
      <CardHeader>
        <CardTitle className="text-destructive">Credenciales que también son tags de rack</CardTitle>
        <CardDescription>
          {conflicts.map(({ operator, rack }) => `${operator.name ? `${operator.name} (${operator.uid})` : operator.uid} es el tag del rack ${rack.name}`).join('; ')}.
          El nodo la acepta como credencial de operador, así que el tag pegado en el rack puede confirmar cambios de estado.
          Quita la credencial o cambia el tag del rack.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}
