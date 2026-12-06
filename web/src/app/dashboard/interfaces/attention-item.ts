import type { VariantProps } from 'class-variance-authority';
import type { badgeVariants } from '@/components/ui/badge';

export interface AttentionItem {
  id: string;
  title: string;
  description: string;
  href: string;
  badge: { label: string; variant: VariantProps<typeof badgeVariants>['variant'] };
}
