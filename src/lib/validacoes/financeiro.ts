import { z } from "zod";
import {
  FORMAS_PAGAMENTO,
  PLANOS_PARCELA,
  SITUACOES_FINANCEIRAS,
} from "@/lib/financeiro/tipos";
import { textoOpcional, uuidSchema } from "@/lib/validacoes/comum";

export const financeiroClienteSchema = z.object({
  limiteCredito: z
    .number({ error: "Informe o limite de crédito." })
    .min(0, "O limite de crédito não pode ser negativo.")
    .nullable(),
  condicaoPagamentoPadrao: z
    .string()
    .trim()
    .max(40, "A condição de pagamento deve ter no máximo 40 caracteres.")
    .nullable(),
  situacaoFinanceira: z.enum(SITUACOES_FINANCEIRAS, {
    error: "Escolha a situação financeira: regular, atenção ou bloqueado.",
  }),
});

export const gerarParcelasSchema = z.object({
  pedidoId: uuidSchema,
  plano: z.enum(PLANOS_PARCELA, {
    error: "Escolha o plano: à vista, 30 dias, 30/60 ou 30/60/90.",
  }),
});

export const baixaTituloSchema = z.object({
  dataPagamento: z
    .string({ error: "Informe a data de pagamento." })
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data de pagamento."),
  formaPagamento: z.enum(FORMAS_PAGAMENTO, {
    error: "Escolha a forma de pagamento.",
  }),
  observacao: textoOpcional(300),
});

export const liberacaoFinanceiraSchema = z.object({
  observacao: textoOpcional(400),
});

export const retencaoFinanceiraSchema = z.object({
  observacao: z
    .string({ error: "Informe a observação interna da retenção." })
    .trim()
    .min(3, "Informe a observação interna da retenção.")
    .max(400),
});
