import { z } from "zod";
import { textoObrigatorio, textoOpcional, uuidSchema } from "@/lib/validacoes/comum";

export const produtoSaneamentoSchema = z.object({
  referencia: textoObrigatorio("Referência do ERP", 40),
  descricaoErp: textoObrigatorio("Descrição do ERP", 300),
  nomeComercial: textoOpcional(200),
  descricaoCliente: textoOpcional(500),
  categoriaId: uuidSchema.optional(),
  cor: textoOpcional(40),
  unidade: textoObrigatorio("Unidade", 20),
  multiploMinimo: z.number().int().min(1).default(1),
  vendavel: z.boolean().default(false),
  publicado: z.boolean().default(false),
});

export const produtoPublicacaoSchema = produtoSaneamentoSchema
  .extend({
    nomeComercial: textoObrigatorio("Nome comercial", 200),
    vendavel: z.literal(true, {
      error: "Só produto de venda pode ser publicado.",
    }),
    publicado: z.literal(true),
    statusSaneamento: z.literal("saneado", {
      error: "O produto precisa estar saneado antes de publicar.",
    }),
  });

/** Campos que o portal pode receber. Sem estoque e sem custo. */
export const produtoPortalSchema = z.object({
  id: uuidSchema,
  referencia: z.string(),
  nomeComercial: z.string(),
  descricaoCliente: z.string().nullable(),
  categoria: z.string().nullable(),
  cor: z.string().nullable(),
  unidade: z.string(),
  multiploMinimo: z.number().int().min(1),
  fotoPath: z.string().nullable(),
  precoAplicado: z.number().nonnegative(),
  origemPreco: z.enum(["negociado", "balcao"]),
  precoBalcao: z.number().nonnegative().nullable(),
});
