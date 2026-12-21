import { z } from "zod";

export const uuidSchema = z.uuid({ error: "Identificador inválido." });

export const textoObrigatorio = (campo: string, maximo = 200) =>
  z
    .string({ error: `${campo} é obrigatório.` })
    .trim()
    .min(1, `${campo} é obrigatório.`)
    .max(maximo, `${campo} deve ter no máximo ${maximo} caracteres.`);

export const textoOpcional = (maximo = 500) =>
  z
    .string()
    .trim()
    .max(maximo, `O texto deve ter no máximo ${maximo} caracteres.`)
    .optional()
    .or(z.literal(""));
