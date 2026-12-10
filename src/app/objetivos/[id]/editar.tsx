import { useLocalSearchParams } from 'expo-router';

import { ActivityGoalFormScreen } from '@/features/goals/ui/ActivityGoalFormScreen';

export default function EditarObjetivoRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ActivityGoalFormScreen goalId={id} />;
}
