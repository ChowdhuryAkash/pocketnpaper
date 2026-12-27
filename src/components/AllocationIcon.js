import { Banknote, CreditCard, PiggyBank, Shield } from 'lucide-react';

const allocationIcons = { banknote: Banknote, saving: PiggyBank, emi: CreditCard, reserve: Shield };

export function AllocationIcon({ type, size = 18 }) {
  const Icon = allocationIcons[type] || Banknote;
  return <Icon size={size} strokeWidth={1.9} />;
}
