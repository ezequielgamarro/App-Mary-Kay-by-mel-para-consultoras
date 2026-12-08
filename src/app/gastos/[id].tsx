import { useLocalSearchParams } from 'expo-router';

import { ExpenseFormScreen } from '@/features/expenses/ui/ExpenseFormScreen';

export default function GastoRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ExpenseFormScreen id={id} />;
}
