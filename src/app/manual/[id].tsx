import { useLocalSearchParams } from 'expo-router';

import { ManualSectionScreen } from '@/features/manual/ui/ManualSectionScreen';

export default function ManualSectionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ManualSectionScreen id={id} />;
}
