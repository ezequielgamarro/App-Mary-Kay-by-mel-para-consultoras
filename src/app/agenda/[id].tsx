import { useLocalSearchParams } from 'expo-router';

import { TaskFormScreen } from '@/features/agenda/ui/TaskFormScreen';

export default function TareaRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TaskFormScreen id={id} />;
}
