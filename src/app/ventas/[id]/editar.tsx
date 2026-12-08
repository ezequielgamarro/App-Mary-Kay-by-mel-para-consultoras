import { useLocalSearchParams } from 'expo-router';

import { SaleFormScreen } from '@/features/sales/ui/SaleFormScreen';

export default function EditarVentaRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SaleFormScreen saleId={id} />;
}
