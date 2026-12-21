import { z } from "zod";

/** Quantidade inteira maior que zero. */
export const quantidadeSchema = z
  .number({ error: "Informe a quantidade." })
  .int("A quantidade deve ser um número inteiro.")
  .positive("A quantidade deve ser maior que zero.");

export function quantidadeEhMultiplo(
  quantidade: number,
  multiploMinimo: number,
): boolean {
  if (multiploMinimo <= 1) {
    return true;
  }
  return quantidade % multiploMinimo === 0;
}

export const itemQuantidadeSchema = z
  .object({
    quantidade: quantidadeSchema,
    multiploMinimo: z.number().int().min(1).default(1),
  })
  .refine(
    (item) => quantidadeEhMultiplo(item.quantidade, item.multiploMinimo),
    {
      error: "A quantidade precisa ser múltiplo do mínimo deste produto.",
      path: ["quantidade"],
    },
  );
