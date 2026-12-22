import { z } from "zod";
import { PAPEIS } from "@/lib/papeis";
import { STATUS_PEDIDO } from "@/lib/pedidos/status";
import { textoOpcional, uuidSchema } from "@/lib/validacoes/comum";
import { quantidadeSchema } from "@/lib/validacoes/quantidade";

export const statusPedidoSchema = z.enum(STATUS_PEDIDO);
export const papelSchema = z.enum(PAPEIS);

export const pedidoItemEnvioSchema = z.object({
  produtoId: uuidSchema,
  quantidade: quantidadeSchema,
  observacao: textoOpcional(300).nullable(),
});

export const pedidoEnvioSchema = z.object({
  chaveIdempotencia: z
    .string({ error: "A chave de envio é obrigatória." })
    .trim()
    .min(8, "A chave de envio é obrigatória.")
    .max(80, "A chave de envio é inválida."),
  observacaoGeral: textoOpcional(1000),
  prazoDesejado: textoOpcional(80),
  itens: z
    .array(pedidoItemEnvioSchema)
    .min(1, "Inclua pelo menos um produto no pedido."),
});

export const PRIORIDADES_ENTREGA = ["normal", "alta", "urgente"] as const;

export const pedidoAprovacaoSchema = z.object({
  pedidoId: uuidSchema.optional(),
  prioridadeEntrega: z.enum(PRIORIDADES_ENTREGA, {
    error: "Escolha a prioridade de entrega: normal, alta ou urgente.",
  }),
  observacaoInterna: textoOpcional(500),
  aguardarLiberacaoFinanceira: z.boolean().optional().default(false),
});

export const pedidoAjusteSchema = z.object({
  pedidoId: uuidSchema,
  motivo: z
    .string({ error: "Informe o que o cliente precisa ajustar." })
    .trim()
    .min(3, "Informe o que o cliente precisa ajustar.")
    .max(1000),
});

export const pedidoRecusaSchema = z.object({
  pedidoId: uuidSchema,
  motivo: z
    .string({ error: "Informe o motivo da recusa." })
    .trim()
    .min(3, "Informe o motivo da recusa.")
    .max(1000),
});

export const pedidoLancamentoErpSchema = z.object({
  pedidoId: uuidSchema.optional(),
  referenciaErp: textoOpcional(40),
});

export const separacaoSchema = z.object({
  volumes: z
    .number({ error: "Informe quantos volumes foram preparados." })
    .int("Os volumes precisam ser um número inteiro.")
    .positive("Informe quantos volumes foram preparados.")
    .max(999, "A quantidade de volumes passou do limite."),
  itens: z
    .array(
      z.object({
        produtoId: uuidSchema,
        separado: z.boolean(),
        quantidadeSeparada: z
          .number({ error: "Informe a quantidade separada." })
          .int("A quantidade separada deve ser um número inteiro.")
          .min(0, "A quantidade separada não pode ser negativa.")
          .max(100000),
      }),
    )
    .min(1, "Inclua os itens da separação."),
});

export const pedidoReenvioAjusteSchema = z.object({
  observacaoGeral: textoOpcional(1000),
  itens: z
    .array(pedidoItemEnvioSchema)
    .min(1, "Inclua pelo menos um produto no pedido."),
});

export const transicaoPedidoSchema = z.object({
  de: statusPedidoSchema,
  para: statusPedidoSchema,
  papel: papelSchema,
});
