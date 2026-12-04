import { useLocalSearchParams } from 'expo-router';

import { ClientDetailScreen } from '@/features/clients/ui/ClientDetailScreen';

export default function ClientaRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ClientDetailScreen clientId={id} />;
}
