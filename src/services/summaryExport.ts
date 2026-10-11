import type { SummaryResult } from './summaryLibrary';
export function downloadSummaryFile(text: string, filename: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], {type}));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
// Use textContent exclusively: source text and model output are never interpreted as HTML.
export function openSummaryPrint(items: SummaryResult[]): void {
  const popup = window.open('', '_blank');
  if (!popup) throw new Error('Permita a abertura da janela de impressão neste navegador.');
  popup.opener = null;
  const doc = popup.document; doc.title = 'MEMORA+ — Resumos de estudo'; doc.documentElement.lang = 'pt-BR';
  const style = doc.createElement('style');
  style.textContent = '@page{size:A4;margin:18mm}body{font:12pt/1.55 Arial,sans-serif;color:#172033;max-width:780px;margin:24px auto;padding:0 16px}h1{font-size:22pt;color:#0f766e}h2{font-size:17pt}h3{font-size:13pt}p,li,blockquote{white-space:pre-wrap;overflow-wrap:anywhere}blockquote{border-left:3px solid #0f766e;padding-left:12px;margin-left:0}article+article{break-before:page}h2,h3{break-after:avoid}button{padding:12px;background:#0f766e;color:white;border:0;border-radius:8px;cursor:pointer}@media print{.controls{display:none}body{margin:0;padding:0;max-width:none}}';
  doc.head.append(style);
  const add = (parent: HTMLElement, tag: string, text: string) => { const node = doc.createElement(tag); node.textContent = text; parent.append(node); return node; };
  const controls = add(doc.body, 'div', 'Na impressão, escolha “Salvar como PDF”. O resumo não é enviado a outro serviço.'); controls.className = 'controls';
  const button = add(controls, 'button', 'Imprimir / salvar PDF') as HTMLButtonElement; button.onclick = () => popup.print();
  for (const item of items) {
    const article = doc.createElement('article'); doc.body.append(article);
    add(article, 'h1', 'MEMORA+'); add(article, 'h2', item.content.title);
    add(article, 'p', `Fonte: ${item.source} • páginas do arquivo: ${item.pages.join(', ')}`);
    add(article, 'p', item.content.summary); add(article, 'h3', 'Pontos-chave');
    const list = add(article, 'ul', ''); item.content.keyPoints.forEach(point => add(list, 'li', point));
    if (item.content.excerpts.length) add(article, 'h3', 'Trechos da fonte');
    item.content.excerpts.forEach(quote => add(article, 'blockquote', quote));
    add(article, 'p', 'Resumo gerado por IA. Confira o material original.');
  }
  popup.focus();
}
