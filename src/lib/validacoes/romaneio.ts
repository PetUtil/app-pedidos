import { z } from "zod";
import { textoObrigatorio, textoOpcional, uuidSchema } from "@/lib/validacoes/comum";

const dataPrevistaSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data prevista no formato AAAA-MM-DD.")
  .optional()
  .or(z.literal(""));

export const romaneioCargaSchema = z.object({
  nomeCarga: textoObrigatorio("Nome da carga ou transportadora", 120),
  motorista: textoOpcional(80),
  placa: textoOpcional(12),
  dataPrevista: dataPrevistaSchema,
  observacao: textoOpcional(500),
});

export const romaneioCriacaoSchema = romaneioCargaSchema.extend({
  pedidoIds: z
    .array(uuidSchema)
    .min(1, "Selecione pelo menos um pedido para a carga."),
});

export const romaneioEdicaoSchema = romaneioCargaSchema;
