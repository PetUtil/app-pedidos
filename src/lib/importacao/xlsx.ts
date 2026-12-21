import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";

function decodificarXml(valor: string): string {
  return valor
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function textosDeNo(xml: string): string {
  const partes: string[] = [];
  const regex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml))) {
    partes.push(decodificarXml(match[1] ?? ""));
  }
  return partes.join("");
}

function lerSharedStrings(xml: string | undefined): string[] {
  if (!xml) {
    return [];
  }
  const itens: string[] = [];
  const regex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml))) {
    itens.push(textosDeNo(match[1] ?? ""));
  }
  return itens;
}

function colunaParaIndice(coluna: string): number {
  let indice = 0;
  for (const char of coluna) {
    indice = indice * 26 + (char.charCodeAt(0) - 64);
  }
  return indice - 1;
}

function lerCelula(atributos: string, corpo: string, shared: string[]): string {
  const tipo = /t="([^"]+)"/.exec(atributos)?.[1];
  if (tipo === "inlineStr") {
    return textosDeNo(corpo);
  }
  const valor = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(corpo)?.[1] ?? "";
  if (tipo === "s") {
    const indice = Number(valor);
    return shared[indice] ?? "";
  }
  return decodificarXml(valor);
}

function lerFolha(xml: string, shared: string[]): string[][] {
  const matriz: string[][] = [];
  const linhas = xml.match(/<row\b[^>]*>[\s\S]*?<\/row>/g) ?? [];

  for (const linhaXml of linhas) {
    const celulas = [...linhaXml.matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)];
    const linha: string[] = [];
    for (const celula of celulas) {
      const atributos = celula[1] ?? "";
      const ref = /r="([A-Z]+)(\d+)"/.exec(atributos);
      const indice = ref ? colunaParaIndice(ref[1] ?? "A") : linha.length;
      while (linha.length < indice) {
        linha.push("");
      }
      linha[indice] = lerCelula(atributos, celula[2] ?? "", shared);
    }
    matriz.push(linha);
  }

  return matriz;
}

function primeiraFolha(arquivos: Record<string, Uint8Array>): string {
  const nomes = Object.keys(arquivos)
    .filter((nome) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(nome))
    .sort();
  if (nomes.length === 0) {
    throw new Error("A planilha Excel não tem aba de dados.");
  }
  return nomes[0] ?? "xl/worksheets/sheet1.xml";
}

export function lerXlsxComoMatriz(bytes: Uint8Array): string[][] {
  const arquivos = unzipSync(bytes);
  const shared = lerSharedStrings(
    arquivos["xl/sharedStrings.xml"]
      ? strFromU8(arquivos["xl/sharedStrings.xml"])
      : undefined,
  );
  const folha = primeiraFolha(arquivos);
  const xml = arquivos[folha];
  if (!xml) {
    throw new Error("Não foi possível ler a aba da planilha.");
  }
  return lerFolha(strFromU8(xml), shared);
}

function escaparXml(valor: string): string {
  return valor
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function colunaLetra(indice: number): string {
  let n = indice + 1;
  let letra = "";
  while (n > 0) {
    const resto = (n - 1) % 26;
    letra = String.fromCharCode(65 + resto) + letra;
    n = Math.floor((n - 1) / 26);
  }
  return letra;
}

/** Gera um .xlsx mínimo (usado nos testes com dados fictícios). */
export function escreverXlsxSimples(matriz: string[][]): Uint8Array {
  const shared: string[] = [];
  const indiceShared = new Map<string, number>();

  function idShared(valor: string): number {
    const existente = indiceShared.get(valor);
    if (existente != null) {
      return existente;
    }
    const id = shared.length;
    shared.push(valor);
    indiceShared.set(valor, id);
    return id;
  }

  const linhasXml = matriz
    .map((linha, iLinha) => {
      const celulas = linha
        .map((valor, iCol) => {
          const ref = `${colunaLetra(iCol)}${iLinha + 1}`;
          const id = idShared(valor);
          return `<c r="${ref}" t="s"><v>${id}</v></c>`;
        })
        .join("");
      return `<row r="${iLinha + 1}">${celulas}</row>`;
    })
    .join("");

  const sharedXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${shared.length}" uniqueCount="${shared.length}">
${shared.map((item) => `<si><t>${escaparXml(item)}</t></si>`).join("")}
</sst>`;

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetData>${linhasXml}</sheetData>
</worksheet>`;

  const arquivos: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
</Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
    "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="Planilha1" sheetId="1" r:id="rId1"/></sheets>
</workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
</Relationships>`),
    "xl/worksheets/sheet1.xml": strToU8(sheetXml),
    "xl/sharedStrings.xml": strToU8(sharedXml),
  };

  return zipSync(arquivos);
}
