import { useNetworkState } from 'expo-network';

/** True when the phone says it has no connection. A weak signal can still look like one. */
export function useOffline(): boolean {
  const { isConnected, isInternetReachable } = useNetworkState();
  return isConnected === false || isInternetReachable === false;
}
