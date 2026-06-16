import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';

export function useNetwork() {
  const [isConnected, setIsConnected] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;

    const update = (state: NetInfoState) => {
      if (!mounted) return;
      const connected = state.isConnected === true && state.isInternetReachable !== false;
      setIsConnected(connected);
    };

    const unsubscribe = NetInfo.addEventListener(update);
    void NetInfo.fetch().then(update);

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  return {
    isConnected,
    isOffline: isConnected === false,
  };
}