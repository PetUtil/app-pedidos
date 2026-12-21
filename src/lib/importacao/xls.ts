/**
 * Leitor mínimo de .xls (BIFF8 em arquivo OLE).
 * Cobre células de texto e número usadas nas planilhas da pasta Financeiro.
 */

const ASSINATURA_OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

function u16(bytes: Uint8Array, offset: number): number {
  return bytes[offset]! | (bytes[offset + 1]! << 8);
}

function u32(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset]! |
      (bytes[offset + 1]! << 8) |
      (bytes[offset + 2]! << 16) |
      (bytes[offset + 3]! << 24)) >>>
    0
  );
}

function ehOle(bytes: Uint8Array): boolean {
  return ASSINATURA_OLE.every((valor, indice) => bytes[indice] === valor);
}

function lerCadeia(
  bytes: Uint8Array,
  fat: number[],
  inicio: number,
  tamanhoSetor: number,
): Uint8Array {
  const partes: Uint8Array[] = [];
  let setor = inicio;
  const vistos = new Set<number>();
  while (setor < 0xfffffffa && !vistos.has(setor)) {
    vistos.add(setor);
    const offset = 512 + setor * tamanhoSetor;
    partes.push(bytes.subarray(offset, offset + tamanhoSetor));
    setor = fat[setor] ?? 0xfffffffe;
  }
  const total = partes.reduce((soma, parte) => soma + parte.length, 0);
  const saida = new Uint8Array(total);
  let cursor = 0;
  for (const parte of partes) {
    saida.set(parte, cursor);
    cursor += parte.length;
  }
  return saida;
}

function extrairWorkbook(bytes: Uint8Array): Uint8Array {
  if (!ehOle(bytes)) {
    throw new Error("O arquivo .xls não está no formato Excel 97-2003.");
  }

  const tamanhoSetor = 1 << u16(bytes, 0x1e);
  const primeiroDir = u32(bytes, 0x30);
  const fatSectorsCount = u32(bytes, 0x2c);
  const fat: number[] = [];

  const difat: number[] = [];
  for (let i = 0; i < 109; i += 1) {
    difat.push(u32(bytes, 0x4c + i * 4));
  }

  for (let i = 0; i < fatSectorsCount; i += 1) {
    const setorFat = difat[i];
    if (setorFat == null || setorFat >= 0xfffffffa) {
      break;
    }
    const offset = 512 + setorFat * tamanhoSetor;
    for (let j = 0; j < tamanhoSetor; j += 4) {
      fat.push(u32(bytes, offset + j));
    }
  }

  const diretorio = lerCadeia(bytes, fat, primeiroDir, tamanhoSetor);
  const entradas = Math.floor(diretorio.length / 128);

  for (let i = 0; i < entradas; i += 1) {
    const base = i * 128;
    const nomeTamanho = u16(diretorio, base + 64);
    if (nomeTamanho < 2) {
      continue;
    }
    let nome = "";
    for (let c = 0; c < nomeTamanho / 2 - 1; c += 1) {
      nome += String.fromCharCode(u16(diretorio, base + c * 2));
    }
    const tipo = diretorio[base + 66];
    if (tipo !== 2) {
      continue;
    }
    if (nome !== "Workbook" && nome !== "Book") {
      continue;
    }
    const inicio = u32(diretorio, base + 116);
    const tamanho = u32(diretorio, base + 120);
    const stream = lerCadeia(bytes, fat, inicio, tamanhoSetor);
    return stream.subarray(0, tamanho);
  }

  throw new Error("Não encontrei a aba de dados no arquivo .xls.");
}

function lerUtf16(bytes: Uint8Array, offset: number, caracteres: number): string {
  let texto = "";
  for (let i = 0; i < caracteres; i += 1) {
    texto += String.fromCharCode(u16(bytes, offset + i * 2));
  }
  return texto;
}

function lerStringBiff(bytes: Uint8Array, offset: number): { texto: string; tamanho: number } {
  const caracteres = u16(bytes, offset);
  const flags = bytes[offset + 2] ?? 0;
  const unicode = (flags & 0x01) !== 0;
  let cursor = offset + 3;
  let texto = "";
  if (unicode) {
    texto = lerUtf16(bytes, cursor, caracteres);
    cursor += caracteres * 2;
  } else {
    for (let i = 0; i < caracteres; i += 1) {
      texto += String.fromCharCode(bytes[cursor + i] ?? 0);
    }
    cursor += caracteres;
  }
  return { texto, tamanho: cursor - offset };
}

function rkParaNumero(rk: number): number {
  const divide = (rk & 0x01) !== 0;
  const inteiro = (rk & 0x02) !== 0;
  let valor: number;
  if (inteiro) {
    valor = rk >> 2;
  } else {
    const buffer = new ArrayBuffer(8);
    const view = new DataView(buffer);
    view.setUint32(4, rk & 0xfffffffc, true);
    valor = view.getFloat64(0, true);
  }
  return divide ? valor / 100 : valor;
}

export function lerXlsComoMatriz(bytes: Uint8Array): string[][] {
  const workbook = extrairWorkbook(bytes);
  const sst: string[] = [];
  const celulas = new Map<string, string>();
  let maxLinha = 0;
  let maxCol = 0;
  let offset = 0;
  let folhaAtual = -1;
  let primeiraFolha = -1;

  while (offset + 4 <= workbook.length) {
    const tipo = u16(workbook, offset);
    const tamanho = u16(workbook, offset + 2);
    const dados = offset + 4;
    if (dados + tamanho > workbook.length) {
      break;
    }

    if (tipo === 0x0809) {
      folhaAtual += 1;
      if (primeiraFolha < 0 && u16(workbook, dados + 2) === 0x0010) {
        primeiraFolha = folhaAtual;
      }
    }

    if (tipo === 0x00fc) {
      let cursor = dados + 8;
      const unicas = u32(workbook, dados + 4);
      for (let i = 0; i < unicas && cursor < dados + tamanho; i += 1) {
        const lida = lerStringBiff(workbook, cursor);
        sst.push(lida.texto);
        cursor += lida.tamanho;
      }
    }

    const naPrimeiraFolha = primeiraFolha < 0 || folhaAtual === primeiraFolha;

    if (naPrimeiraFolha && tipo === 0x00fd) {
      const linha = u16(workbook, dados);
      const coluna = u16(workbook, dados + 2);
      const indice = u32(workbook, dados + 6);
      celulas.set(`${linha}:${coluna}`, sst[indice] ?? "");
      maxLinha = Math.max(maxLinha, linha);
      maxCol = Math.max(maxCol, coluna);
    }

    if (naPrimeiraFolha && tipo === 0x0204) {
      const linha = u16(workbook, dados);
      const coluna = u16(workbook, dados + 2);
      const lida = lerStringBiff(workbook, dados + 6);
      celulas.set(`${linha}:${coluna}`, lida.texto);
      maxLinha = Math.max(maxLinha, linha);
      maxCol = Math.max(maxCol, coluna);
    }

    if (naPrimeiraFolha && tipo === 0x0203) {
      const linha = u16(workbook, dados);
      const coluna = u16(workbook, dados + 2);
      const view = new DataView(workbook.buffer, workbook.byteOffset + dados + 6, 8);
      const numero = view.getFloat64(0, true);
      celulas.set(`${linha}:${coluna}`, String(numero));
      maxLinha = Math.max(maxLinha, linha);
      maxCol = Math.max(maxCol, coluna);
    }

    if (naPrimeiraFolha && tipo === 0x027e) {
      const linha = u16(workbook, dados);
      const coluna = u16(workbook, dados + 2);
      const numero = rkParaNumero(u32(workbook, dados + 6));
      celulas.set(`${linha}:${coluna}`, String(numero));
      maxLinha = Math.max(maxLinha, linha);
      maxCol = Math.max(maxCol, coluna);
    }

    offset = dados + tamanho;
  }

  const matriz: string[][] = [];
  for (let l = 0; l <= maxLinha; l += 1) {
    const linha: string[] = [];
    for (let c = 0; c <= maxCol; c += 1) {
      linha.push(celulas.get(`${l}:${c}`) ?? "");
    }
    matriz.push(linha);
  }
  return matriz;
}

function escreverU16(valor: number): Uint8Array {
  return Uint8Array.of(valor & 0xff, (valor >> 8) & 0xff);
}

function registro(tipo: number, dados: Uint8Array): Uint8Array {
  const saida = new Uint8Array(4 + dados.length);
  saida.set(escreverU16(tipo), 0);
  saida.set(escreverU16(dados.length), 2);
  saida.set(dados, 4);
  return saida;
}

function concatenar(partes: Uint8Array[]): Uint8Array {
  const total = partes.reduce((soma, parte) => soma + parte.length, 0);
  const saida = new Uint8Array(total);
  let cursor = 0;
  for (const parte of partes) {
    saida.set(parte, cursor);
    cursor += parte.length;
  }
  return saida;
}

/** Gera um .xls BIFF mínimo com células LABEL (testes com dados fictícios). */
export function escreverXlsSimples(matriz: string[][]): Uint8Array {
  const registros: Uint8Array[] = [];
  const bof = new Uint8Array(16);
  bof[0] = 0x00;
  bof[1] = 0x06;
  bof[2] = 0x10;
  bof[3] = 0x00;
  registros.push(registro(0x0809, bof));

  matriz.forEach((linha, iLinha) => {
    linha.forEach((valor, iCol) => {
      const texto = valor ?? "";
      const dados = new Uint8Array(9 + texto.length);
      dados[0] = iLinha & 0xff;
      dados[1] = (iLinha >> 8) & 0xff;
      dados[2] = iCol & 0xff;
      dados[3] = (iCol >> 8) & 0xff;
      dados[6] = texto.length & 0xff;
      dados[7] = (texto.length >> 8) & 0xff;
      dados[8] = 0;
      for (let i = 0; i < texto.length; i += 1) {
        dados[9 + i] = texto.charCodeAt(i) & 0xff;
      }
      registros.push(registro(0x0204, dados));
    });
  });

  registros.push(registro(0x000a, new Uint8Array()));
  const workbook = concatenar(registros);

  const tamanhoSetor = 512;
  const setoresWorkbook = Math.max(1, Math.ceil(workbook.length / tamanhoSetor));
  const setorDir = setoresWorkbook;
  const setorFat = setoresWorkbook + 1;
  const totalSetores = setorFat + 1;
  const arquivo = new Uint8Array(512 + totalSetores * tamanhoSetor);
  arquivo.fill(0xff);

  arquivo.set(ASSINATURA_OLE, 0);
  arquivo.fill(0, 0x18, 0x4c);
  arquivo[0x1c] = 0xfe;
  arquivo[0x1d] = 0xff;
  arquivo[0x1e] = 9;
  arquivo[0x1f] = 0;
  arquivo[0x20] = 6;
  arquivo[0x2c] = 1;
  arquivo[0x30] = setorDir;
  arquivo[0x38] = 0;
  arquivo[0x39] = 0x10;
  arquivo[0x40] = 0;
  arquivo[0x44] = 0xfe;
  arquivo[0x45] = 0xff;
  arquivo[0x46] = 0xff;
  arquivo[0x47] = 0xff;
  arquivo[0x4c] = setorFat;

  for (let i = 0; i < setoresWorkbook; i += 1) {
    const fatOffset = 512 + setorFat * tamanhoSetor + i * 4;
    const proximo = i === setoresWorkbook - 1 ? 0xfffffffe : i + 1;
    arquivo[fatOffset] = proximo & 0xff;
    arquivo[fatOffset + 1] = (proximo >> 8) & 0xff;
    arquivo[fatOffset + 2] = (proximo >> 16) & 0xff;
    arquivo[fatOffset + 3] = (proximo >> 24) & 0xff;
    const destino = 512 + i * tamanhoSetor;
    arquivo.set(
      workbook.subarray(i * tamanhoSetor, (i + 1) * tamanhoSetor),
      destino,
    );
  }

  const dirFat = 512 + setorFat * tamanhoSetor + setorDir * 4;
  arquivo[dirFat] = 0xfe;
  arquivo[dirFat + 1] = 0xff;
  arquivo[dirFat + 2] = 0xff;
  arquivo[dirFat + 3] = 0xff;

  const fatFat = 512 + setorFat * tamanhoSetor + setorFat * 4;
  arquivo[fatFat] = 0xfd;
  arquivo[fatFat + 1] = 0xff;
  arquivo[fatFat + 2] = 0xff;
  arquivo[fatFat + 3] = 0xff;

  function escreverEntrada(
    indice: number,
    nome: string,
    tipo: number,
    inicio: number,
    tamanho: number,
  ) {
    const base = 512 + setorDir * tamanhoSetor + indice * 128;
    for (let i = 0; i < nome.length; i += 1) {
      arquivo[base + i * 2] = nome.charCodeAt(i);
    }
    const nomeBytes = (nome.length + 1) * 2;
    arquivo[base + 64] = nomeBytes & 0xff;
    arquivo[base + 65] = (nomeBytes >> 8) & 0xff;
    arquivo[base + 66] = tipo;
    arquivo[base + 116] = inicio & 0xff;
    arquivo[base + 117] = (inicio >> 8) & 0xff;
    arquivo[base + 118] = (inicio >> 16) & 0xff;
    arquivo[base + 119] = (inicio >> 24) & 0xff;
    arquivo[base + 120] = tamanho & 0xff;
    arquivo[base + 121] = (tamanho >> 8) & 0xff;
    arquivo[base + 122] = (tamanho >> 16) & 0xff;
    arquivo[base + 123] = (tamanho >> 24) & 0xff;
  }

  const dirOffset = 512 + setorDir * tamanhoSetor;
  arquivo.fill(0, dirOffset, dirOffset + tamanhoSetor);
  escreverEntrada(0, "Root Entry", 5, 0xfffffffe, 0);
  escreverEntrada(1, "Workbook", 2, 0, workbook.length);

  return arquivo;
}
