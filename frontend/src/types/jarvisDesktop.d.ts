export {};

declare global {
  interface Window {
    jarvisDesktop?: {
      readonly isDesktop: true;
      readonly version?: string;
      executeLocalCommand: (text: string) => Promise<{ handled: boolean; message?: string; error?: string }>;
      showAssistant: () => Promise<boolean>;
      notify?: (title: string, body: string) => Promise<boolean>;
      authorizeMicrophone: () => Promise<boolean>;
      loadSession?: () => Promise<string | null>;
      saveSession?: (token: string) => Promise<boolean>;
      clearSession?: () => Promise<boolean>;
    };
  }
}

