import { useCallback } from 'react';
import { useNavigation } from 'expo-router';

/** Opens the sidebar from any page in it (the action travels up to the drawer). */
export function useOpenMenu(): () => void {
  const navigation = useNavigation<{ openDrawer?: () => void }>();
  return useCallback(() => navigation.openDrawer?.(), [navigation]);
}
