interface CapacitorPluginListener {
  remove?: () => void;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    Camera?: {
      getPhoto: (options: Record<string, unknown>) => Promise<{
        dataUrl?: string;
        webPath?: string;
        format?: string;
      }>;
    };
    Geolocation?: {
      getCurrentPosition: (options?: Record<string, unknown>) => Promise<{
        timestamp?: number;
        coords: {
          latitude: number;
          longitude: number;
          accuracy?: number;
          heading?: number | null;
          speed?: number | null;
        };
      }>;
    };
    PushNotifications?: {
      requestPermissions: () => Promise<{ receive: string }>;
      register: () => Promise<void>;
      addListener: (event: string, cb: (payload: any) => void) => Promise<CapacitorPluginListener> | CapacitorPluginListener;
    };
    App?: {
      addListener: (event: string, cb: (payload: { url?: string }) => void) => Promise<CapacitorPluginListener> | CapacitorPluginListener;
    };
  };
}

interface Window {
  Capacitor?: CapacitorGlobal;
}
