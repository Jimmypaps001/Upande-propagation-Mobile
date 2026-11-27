import { useCallback } from 'react';
import { useRouter } from 'expo-router';

/** Back to wherever this screen was opened from, or Home when there is nothing behind it. */
export function useGoBack(): () => void {
  const router = useRouter();
  return useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);
}
