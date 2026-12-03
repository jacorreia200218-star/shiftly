/** Implementação para a pré-visualização web (download direto). */
function download(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareText(filename: string, content: string, mimeType: string) {
  download(filename, content, mimeType);
}

export async function sharePDF(_filename: string, html: string) {
  const w = window.open('', '_blank');
  if (!w) throw new Error('Permita janelas pop-up para gerar o PDF.');
  w.document.write(html);
  w.document.close();
  w.focus();
  w.print();
}

export async function pickTextFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return resolve(null);
      f.text().then(resolve, () => resolve(null));
    };
    input.click();
  });
}
