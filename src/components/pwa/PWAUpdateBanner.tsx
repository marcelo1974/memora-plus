import {useEffect, useState} from 'react';
import {canApplyPwaUpdate, pwaUpdates} from '../../services/pwaUpdates';
import {StorageService} from '../../services/storageService';

export function PWAUpdateBanner({view}: {view: string}) {
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => pwaUpdates.subscribe(setAvailable), []);
  if (!available) return null;
  const safe = canApplyPwaUpdate(view);
  return <aside role="status" aria-live="polite" className="border-b border-teal-600 bg-teal-50 dark:bg-teal-950 p-4 flex flex-wrap items-center gap-3">
    <div className="flex-1 min-w-48">
      <p className="font-bold">Nova versão do MEMORA+ disponível</p>
      <p className="text-sm">{safe ? 'Atualize quando estiver pronto. Os dados salvos neste aparelho serão mantidos.' : 'Conclua seu estudo ou salve o material e volte ao Início para atualizar.'}</p>
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
    </div>
    <button disabled={!safe || busy} className="rounded-lg bg-teal-700 text-white px-4 py-2 disabled:opacity-50" onClick={() => {
      if (!window.confirm('Atualizar e recarregar o MEMORA+ agora? Confira se todo o material em andamento foi salvo.')) return;
      setBusy(true); setError('');
      void pwaUpdates.apply(() => StorageService.flushWrites()).catch(error => {
        setError(error instanceof Error ? error.message : 'Não foi possível atualizar.'); setBusy(false);
      });
    }}>{busy ? 'Atualizando…' : 'Atualizar agora'}</button>
  </aside>;
}
