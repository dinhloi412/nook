import type { LucideIcon } from 'lucide-react';
export function Icon({
  icon: I,
  ...props
}: {
  icon: LucideIcon;
  size?: number;
  className?: string;
}) {
  return <I size={19} strokeWidth={1.7} aria-hidden="true" {...props} />;
}
