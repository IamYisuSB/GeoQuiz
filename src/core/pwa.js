// App instalable (PWA): registra el service worker y guarda el aviso de instalación del navegador.
let installPrompt = null;
const listeners = new Set();

export function initPwa() {
  if (typeof window === 'undefined') return;

  // Solo en producción: en desarrollo el service worker serviría archivos antiguos.
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('No se pudo registrar el service worker', err));
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // lo enseñamos nosotros, con un botón en el menú
    installPrompt = e;
    listeners.forEach((fn) => fn());
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    listeners.forEach((fn) => fn());
  });
}

export const canInstall = () => !!installPrompt;

/** Abre el diálogo de instalación del navegador. Devuelve true si el usuario acepta. */
export async function promptInstall() {
  if (!installPrompt) return false;
  const prompt = installPrompt;
  installPrompt = null;
  prompt.prompt();
  const { outcome } = await prompt.userChoice;
  return outcome === 'accepted';
}

export const onInstallChange = (fn) => listeners.add(fn);
