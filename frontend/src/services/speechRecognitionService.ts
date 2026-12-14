import { saveJarvisPermission } from "./permissionsService";

type RecognitionCallback = (text: string) => void;
type ErrorCallback = (message: string) => void;

type BrowserSpeechRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart?: () => void;
  onend?: () => void;
  onerror?: (event: { error?: string }) => void;
  onresult?: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  start: () => void;
  stop: () => void;
  abort?: () => void;
};

declare global {
  interface Window {
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    SpeechRecognition?: new () => BrowserSpeechRecognition;
  }
}

let activeRecognition: BrowserSpeechRecognition | null = null;
let transcriptHandler: RecognitionCallback | null = null;
let errorHandler: ErrorCallback | null = null;

export function isSpeechRecognitionSupported() {
  return typeof window !== "undefined" && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export async function requestMicrophonePermission() {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return false;
  if (typeof window !== "undefined" && window.jarvisDesktop && !(await window.jarvisDesktop.authorizeMicrophone())) return false;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    saveJarvisPermission("microphone", true);
    return true;
  } catch {
    return false;
  }
}

export function onTranscript(callback: RecognitionCallback) {
  transcriptHandler = callback;
}

export function onError(callback: ErrorCallback) {
  errorHandler = callback;
}

export function startListening(options: {
  lang?: string;
  onStart?: () => void;
  onEnd?: () => void;
  onTranscript?: RecognitionCallback;
  onError?: ErrorCallback;
} = {}) {
  if (!isSpeechRecognitionSupported()) {
    errorHandler?.("Reconhecimento de voz indisponivel neste navegador. Use o campo de texto.");
    return false;
  }
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  activeRecognition = new Recognition!();
  activeRecognition.lang = options.lang || "pt-BR";
  activeRecognition.continuous = false;
  activeRecognition.interimResults = false;
  activeRecognition.onstart = options.onStart;
  activeRecognition.onend = options.onEnd;
  activeRecognition.onerror = (event) => {
    const denied = event.error === "not-allowed" || event.error === "service-not-allowed";
    (options.onError || errorHandler)?.(denied ? "Permissao do microfone ou do servico de reconhecimento negada pelo navegador." : "Nao foi possivel capturar o audio agora.");
  };
  activeRecognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript || "";
    (options.onTranscript || transcriptHandler)?.(transcript);
  };
  try {
    activeRecognition.start();
  } catch {
    activeRecognition = null;
    (options.onError || errorHandler)?.("Nao foi possivel iniciar o reconhecimento de voz agora.");
    return false;
  }
  return true;
}

export function stopListening() {
  activeRecognition?.stop();
  activeRecognition = null;
}

