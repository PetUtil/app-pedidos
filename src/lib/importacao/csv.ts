function detectarSeparador(texto: string): string {
  const primeira = texto.split(/\r?\n/).find((linha) => linha.trim()) ?? "";
  const pontoVirgula = (primeira.match(/;/g) ?? []).length;
  const virgula = (primeira.match(/,/g) ?? []).length;
  const tab = (primeira.match(/\t/g) ?? []).length;
  if (tab > pontoVirgula && tab > virgula) {
    return "\t";
  }
  return pontoVirgula > virgula ? ";" : ",";
}

export function lerCsvComoMatriz(conteudo: string): string[][] {
  const texto = conteudo.replace(/^\uFEFF/, "");
  const separador = detectarSeparador(texto);
  const matriz: string[][] = [];
  let linha: string[] = [];
  let atual = "";
  let emAspas = false;

  for (let i = 0; i < texto.length; i += 1) {
    const char = texto[i];
    const proximo = texto[i + 1];

    if (emAspas) {
      if (char === '"' && proximo === '"') {
        atual += '"';
        i += 1;
      } else if (char === '"') {
        emAspas = false;
      } else {
        atual += char;
      }
      continue;
    }

    if (char === '"') {
      emAspas = true;
      continue;
    }

    if (char === separador) {
      linha.push(atual);
      atual = "";
      continue;
    }

    if (char === "\n") {
      linha.push(atual);
      matriz.push(linha);
      linha = [];
      atual = "";
      continue;
    }

    if (char === "\r") {
      continue;
    }

    atual += char;
  }

  if (atual.length > 0 || linha.length > 0) {
    linha.push(atual);
    matriz.push(linha);
  }

  return matriz;
}
