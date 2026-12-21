import { z } from "zod";
import { textoObrigatorio, uuidSchema } from "@/lib/validacoes/comum";

export const conviteCriacaoSchema = z.object({
  clienteId: uuidSchema,
  email: z.email({ error: "Informe um e-mail válido." }),
  validadeDias: z.number().int().min(1).max(30).default(7),
});

export const conviteAtivacaoSchema = z.object({
  token: textoObrigatorio("Token do convite", 200),
  senha: z
    .string({ error: "Informe a senha." })
    .min(8, "A senha deve ter pelo menos 8 caracteres.")
    .max(72, "A senha deve ter no máximo 72 caracteres."),
  aceitouTermos: z.literal(true, {
    error: "É preciso aceitar os termos de uso e a política de privacidade.",
  }),
  termosVersao: textoObrigatorio("Versão dos termos", 40),
});
