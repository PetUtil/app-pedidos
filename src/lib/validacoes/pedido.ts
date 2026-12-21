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
  observacao: textoOpcional(300),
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

export const pedidoAprovacaoSchema = z.object({
  pedidoId: uuidSchema,
  prioridadeEntrega: textoOpcional(80),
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
  pedidoId: uuidSchema,
  referenciaErp: textoOpcional(40),
});

export const transicaoPedidoSchema = z.object({
  de: statusPedidoSchema,
  para: statusPedidoSchema,
  papel: papelSchema,
});
