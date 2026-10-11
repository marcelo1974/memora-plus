import React, {useEffect, useState} from 'react';
import {summaryLibrary, type SavedSummary} from '../../services/summaryLibrary';
import {downloadSummaryFile, openSummaryPrint} from '../../services/summaryExport';
export default function SummaryLibraryView({revision}: {revision: number}) {
  const [items, setItems] = useState<SavedSummary[]>([]);
  const [query, setQuery] = useState(''); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const refresh = async () => { setItems(await summaryLibrary.list()); };
  useEffect(() => { let active = true; void summaryLibrary.list().then(rows => {if (active) setItems(rows);}).catch(() => {if (active) setMessage('Não foi possível ler a biblioteca local.');}); return () => {active = false;}; }, [revision]);
  const run = async (action: () => Promise<void>) => { setBusy(true); setMessage(''); try {await action();} catch(error) {setMessage(error instanceof Error ? error.message : 'Falha no armazenamento de resumos.');} finally {setBusy(false);} };
  const button = 'rounded-lg border border-teal-600 px-3 py-2 text-sm disabled:opacity-50';
  return <section className="rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
    <h3 className="font-bold text-lg">Minha biblioteca de resumos ({items.length})</h3>
    <p className="text-sm text-slate-500">Salvos neste aparelho e disponíveis offline. Use Configurações → Sincronizar Agora, com a mesma conta nos dois aparelhos, para transferir resumos pela nuvem. O backup geral não inclui resumos; guarde também o backup abaixo. Excluir aqui remove apenas deste aparelho: a próxima sincronização pode recuperar o resumo da nuvem.</p>
    <div className="flex flex-wrap gap-3"><button className={button} disabled={busy} onClick={() => void run(async () => {downloadSummaryFile(await summaryLibrary.exportBackup(), 'memora-backup-resumos.json', 'application/json'); setMessage('Backup de resumos preparado. Confira o download.');})}>Exportar backup de resumos</button>
    <label className={button}>Importar backup de resumos<input aria-label="Importar backup de resumos" type="file" accept=".json,application/json" disabled={busy} className="block max-w-full text-xs mt-2" onChange={event => {const file = event.target.files?.[0]; event.target.value = ''; if (file) void run(async () => {if (file.size > 10 * 1024 * 1024) throw new Error('Backup maior que 10 MB.'); const count = await summaryLibrary.importBackup(await file.text()); await refresh(); setMessage(`${count} resumos adicionados à biblioteca local.`);});}} /></label></div>
    <p role="status" aria-live="polite" className="text-sm">{message}</p>
    <input aria-label="Buscar resumos" placeholder="Buscar título ou arquivo de origem" value={query} onChange={event => setQuery(event.target.value)} className="w-full rounded-lg border p-3 text-sm bg-white dark:bg-slate-900" />
    {items.length === 0 && <p className="text-sm">Nenhum resumo salvo. Gere um resumo acima e clique em Salvar resumos na biblioteca.</p>}
    {items.filter(item => `${item.content.title} ${item.source}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))).map(item => <article key={item.id} className="border rounded-xl p-4 space-y-3 text-sm">
      <details><summary className="cursor-pointer font-bold">{item.content.title}</summary><p className="mt-3 text-xs break-all">{item.source} · páginas {item.pages.join(', ')} · {new Date(item.createdAt).toLocaleDateString('pt-BR')}</p><p className="whitespace-pre-wrap mt-3">{item.content.summary}</p><ul className="list-disc pl-5 mt-3">{item.content.keyPoints.map((point, i) => <li key={i}>{point}</li>)}</ul>{item.content.excerpts.map((quote, i) => <blockquote key={i} className="border-l-2 pl-3 mt-3 whitespace-pre-wrap">{quote}</blockquote>)}</details>
      <div className="flex flex-wrap gap-3"><button className={button} disabled={busy} onClick={() => {try {openSummaryPrint([item]);} catch(error) {setMessage(error instanceof Error ? error.message : 'Falha ao abrir impressão.');}}}>Imprimir / salvar PDF</button><button className={button} disabled={busy} onClick={() => {if (window.confirm(`Excluir o resumo “${item.content.title}” deste aparelho?`)) void run(async () => {await summaryLibrary.remove(item.id); await refresh(); setMessage('Resumo excluído do aparelho.');});}}>Excluir resumo</button></div>
    </article>)}
  </section>;
}
