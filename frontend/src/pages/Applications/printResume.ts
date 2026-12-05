/** Imprime somente a prévia revisada, sem enviar dados a outro serviço. */
export function printResume(article: HTMLElement, name: string, language = "pt-BR", pageLimit: 1 | 2 = 1): void {
  const page = window.open("", "_blank", "width=900,height=750");
  if (!page) {
    throw new Error("O navegador bloqueou a janela do currículo. Permita pop-ups para esta plataforma e tente novamente.");
  }
  let exceedsLimit: boolean;
  try {
    page.opener = null;
    const doc = page.document;
    doc.title = `Currículo - ${name}`;
    doc.documentElement.lang = language;
    const style = doc.createElement("style");
    style.textContent = `
      @page { size: A4; margin: 16mm; }
      * { box-sizing: border-box; }
      body { margin: 0; background: white; color: #111; font: 11pt Arial, sans-serif; line-height: 1.32; }
      article { width: 178mm; margin: 24px auto; overflow-wrap: anywhere; }
      header { border-bottom: 1px solid #555; padding-bottom: 6px; }
      h2 { margin: 0 0 5px; font-size: 20pt; }
      h3 { margin: 10px 0 4px; font-size: 12pt; border-bottom: 1px solid #ccc; padding-bottom: 3px; break-after: avoid; }
      p { margin: 2px 0; }
      ul { margin: 3px 0 6px; padding-left: 20px; }
      li { margin-bottom: 2px; }
      a { color: #111; text-decoration: none; }
      ul:empty { display: none; }
      header, li { break-inside: avoid; }
      @media print { article { margin: 0; } }
    `;
    doc.head.append(style);
    const copy = article.cloneNode(true) as HTMLElement;
    // O documento contém somente elementos renderizados pelo React; nenhum HTML
    // do perfil é interpretado como marcação.
    copy.querySelectorAll("a").forEach((link) => {
      link.removeAttribute("target");
    });
    doc.body.replaceChildren(copy);
    // Meça na largura de impressão. Reserve espaço para quebras de títulos e listas.
    const pageHeight = doc.createElement("div");
    pageHeight.style.height = pageLimit === 1 ? "264mm" : "500mm";
    doc.body.append(pageHeight);
    exceedsLimit = copy.getBoundingClientRect().height > pageHeight.getBoundingClientRect().height;
    pageHeight.remove();
    if (exceedsLimit) {
      page.close();
    } else {
      page.focus();
      page.print();
    }
  } catch {
    page.close();
    throw new Error("Não foi possível abrir o currículo para salvar em PDF. Tente novamente.");
  }
  if (exceedsLimit) {
    throw new Error(pageLimit === 1
      ? "O currículo pode passar de uma página. Ajuste a seleção de conteúdo ou escolha até duas páginas e revise a prévia."
      : "O currículo pode passar de duas páginas. Reduza a seleção de conteúdo e revise a prévia.");
  }
}
