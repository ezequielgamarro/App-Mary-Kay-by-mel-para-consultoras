import { useLocalSearchParams } from 'expo-router';

import { MeetingDetailScreen } from '@/features/meetings/ui/MeetingDetailScreen';

export default function ReunionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MeetingDetailScreen id={id} />;
}
