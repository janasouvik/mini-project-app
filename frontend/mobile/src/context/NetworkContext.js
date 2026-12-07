import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as Network from 'expo-network';

const NetworkContext = createContext({
  isOnline: true,
  networkType: 'UNKNOWN',
  refreshNetworkState: async () => {},
});

export function NetworkProvider({ children }) {
  const [isOnline, setIsOnline] = useState(true);
  const [networkType, setNetworkType] = useState('UNKNOWN');

  const refreshNetworkState = useCallback(async () => {
    try {
      const state = await Network.getNetworkStateAsync();
      const online = Boolean(state.isConnected && state.isInternetReachable !== false);
      setIsOnline(online);
      setNetworkType(state.type || 'UNKNOWN');
      return online;
    } catch {
      return isOnline;
    }
  }, [isOnline]);

  useEffect(() => {
    refreshNetworkState();
    const subscription = Network.addNetworkStateListener((state) => {
      const online = Boolean(state.isConnected && state.isInternetReachable !== false);
      setIsOnline(online);
      setNetworkType(state.type || 'UNKNOWN');
    });
    return () => subscription.remove();
  }, [refreshNetworkState]);

  return (
    <NetworkContext.Provider value={{ isOnline, networkType, refreshNetworkState }}>
      {children}
    </NetworkContext.Provider>
  );
}

export function useNetwork() {
  return useContext(NetworkContext);
}
