import { useLocalSearchParams } from 'expo-router';

import { MeetingFormScreen } from '@/features/meetings/ui/MeetingFormScreen';

export default function EditarReunionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MeetingFormScreen id={id} />;
}
