import { z } from "zod";
import { textoObrigatorio, textoOpcional, uuidSchema } from "@/lib/validacoes/comum";
import { quantidadeSchema } from "@/lib/validacoes/quantidade";

export const cargaCriacaoSchema = z.object({
  codigo: textoObrigatorio("Código da carga", 40),
  descricaoTransporte: textoOpcional(200),
  dataPrevista: z.iso.date().optional(),
});

export const romaneioItemSchema = z.object({
  pedidoId: uuidSchema,
  pedidoItemId: uuidSchema,
  clienteId: uuidSchema,
  quantidade: quantidadeSchema,
  volumes: z
    .number({ error: "Informe a quantidade de volumes." })
    .int("Os volumes devem ser um número inteiro.")
    .positive("Os volumes devem ser maiores que zero."),
});

export const romaneioEmissaoSchema = z.object({
  cargaId: uuidSchema,
  itens: z
    .array(romaneioItemSchema)
    .min(1, "O romaneio precisa ter pelo menos um item."),
});
