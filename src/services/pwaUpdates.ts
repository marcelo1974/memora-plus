/** Coordinates updates without reloading a running study session. */
export class PwaUpdates {
  private available = false;
  private activatedUpdate = false;
  private registration: ServiceWorkerRegistration | null = null;
  private listeners = new Set<(available: boolean) => void>();
  private stopMonitoring: (() => void) | null = null;

  subscribe(listener: (available: boolean) => void): () => void {
    this.listeners.add(listener);
    listener(this.available);
    return () => { this.listeners.delete(listener); };
  }

  private announce(): void {
    this.available = true;
    this.listeners.forEach(listener => listener(true));
  }

  monitor(registration: ServiceWorkerRegistration): void {
    if (this.registration === registration) return;
    this.stopMonitoring?.();
    this.registration = registration;
    let controlled = Boolean(navigator.serviceWorker.controller);
    const inspected = new Set<ServiceWorker>();
    const inspect = () => {
      if (registration.waiting && navigator.serviceWorker.controller) this.announce();
    };
    const watch = () => {
      inspect();
      const worker = registration.installing;
      if (worker && !inspected.has(worker)) {
        inspected.add(worker);
        worker.addEventListener('statechange', inspect);
      }
    };
    const controllerChanged = () => {
      // Another tab can activate a worker. Keep this tab's unsaved work intact.
      if (controlled) { this.activatedUpdate = true; this.announce(); }
      controlled = true;
    };
    let lastCheck = 0;
    const check = () => {
      if (!navigator.onLine || document.visibilityState !== 'visible' || Date.now() - lastCheck < 60000) return;
      lastCheck = Date.now();
      void registration.update().then(inspect).catch(() => { /* Retain the working offline version. */ });
    };
    watch();
    registration.addEventListener('updatefound', watch);
    navigator.serviceWorker.addEventListener('controllerchange', controllerChanged);
    window.addEventListener('online', check);
    document.addEventListener('visibilitychange', check);
    const timer = setInterval(check, 5 * 60 * 1000);
    this.stopMonitoring = () => {
      clearInterval(timer);
      registration.removeEventListener('updatefound', watch);
      navigator.serviceWorker.removeEventListener('controllerchange', controllerChanged);
      window.removeEventListener('online', check);
      document.removeEventListener('visibilitychange', check);
      inspected.forEach(worker => worker.removeEventListener('statechange', inspect));
    };
    check();
  }

  dispose(): void { this.stopMonitoring?.(); this.stopMonitoring = null; this.registration = null; }

  async apply(flush: () => Promise<void>): Promise<void> {
    if (!this.available) throw new Error('Nenhuma atualização pronta.');
    if (!navigator.onLine) throw new Error('Conecte-se à internet para atualizar.');
    await flush();
    const worker = this.registration?.waiting;
    if (worker) {
      await new Promise<void>((resolve, reject) => {
        const changed = () => { cleanup(); resolve(); };
        const timer = setTimeout(() => { cleanup(); reject(new Error('A atualização demorou. Tente novamente; seus dados foram mantidos.')); }, 15000);
        const cleanup = () => { clearTimeout(timer); navigator.serviceWorker.removeEventListener('controllerchange', changed); };
        navigator.serviceWorker.addEventListener('controllerchange', changed);
        try { worker.postMessage({type: 'SKIP_WAITING'}); }
        catch (error) { cleanup(); reject(error); }
      });
    } else if (!this.activatedUpdate) {
      throw new Error('A atualização ainda não está pronta. Tente novamente.');
    }
    window.location.reload();
  }
}

// Restrict reload to the home screen, away from forms and asynchronous sync/generation.
export function canApplyPwaUpdate(view: string): boolean { return view === 'dashboard'; }
export const pwaUpdates = new PwaUpdates();
