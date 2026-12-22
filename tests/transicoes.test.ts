import { describe, expect, it } from "vitest";
import {
  podeMarcarLancamentoErp,
  proximosStatus,
  transicaoPermitida,
} from "@/lib/pedidos/transicoes";

describe("transições de status do pedido", () => {
  it("cliente envia rascunho e reenvia depois de ajuste", () => {
    expect(transicaoPermitida("rascunho", "enviado", "cliente")).toBe(true);
    expect(transicaoPermitida("ajuste_solicitado", "enviado", "cliente")).toBe(
      true,
    );
  });

  it("só o dono aprova, pede ajuste ou recusa", () => {
    expect(transicaoPermitida("em_validacao", "aprovado", "dono")).toBe(true);
    expect(transicaoPermitida("em_validacao", "ajuste_solicitado", "dono")).toBe(
      true,
    );
    expect(transicaoPermitida("em_validacao", "recusado", "dono")).toBe(true);

    expect(transicaoPermitida("em_validacao", "aprovado", "financeiro")).toBe(
      false,
    );
    expect(transicaoPermitida("em_validacao", "aprovado", "cliente")).toBe(
      false,
    );
  });

  it("liberação financeira é opcional: aprovado pode ir direto à produção", () => {
    expect(transicaoPermitida("aprovado", "expedido_producao", "financeiro")).toBe(
      true,
    );
    expect(transicaoPermitida("aprovado", "expedido_producao", "producao")).toBe(
      true,
    );
    expect(transicaoPermitida("aprovado", "expedido_producao", "cliente")).toBe(
      false,
    );
    expect(
      transicaoPermitida(
        "aprovado",
        "aguardando_liberacao_financeira",
        "financeiro",
      ),
    ).toBe(true);
    expect(
      transicaoPermitida(
        "em_validacao",
        "aguardando_liberacao_financeira",
        "dono",
      ),
    ).toBe(true);
    expect(
      transicaoPermitida(
        "aguardando_liberacao_financeira",
        "aprovado",
        "financeiro",
      ),
    ).toBe(true);
    expect(
      transicaoPermitida(
        "aguardando_liberacao_financeira",
        "aprovado",
        "producao",
      ),
    ).toBe(false);
  });

  it("produção segue até o transporte", () => {
    expect(
      transicaoPermitida(
        "expedido_producao",
        "em_producao_separacao",
        "producao",
      ),
    ).toBe(true);
    expect(
      transicaoPermitida(
        "em_producao_separacao",
        "expedido_transporte",
        "producao",
      ),
    ).toBe(true);
  });

  it("não permite pular etapas nem voltar de status final", () => {
    expect(transicaoPermitida("enviado", "aprovado", "dono")).toBe(false);
    expect(transicaoPermitida("recusado", "aprovado", "dono")).toBe(false);
    expect(transicaoPermitida("expedido_transporte", "cancelado", "dono")).toBe(
      false,
    );
    expect(proximosStatus("cancelado", "dono")).toEqual([]);
  });

  it("lançamento manual no ERP só depois de aprovado", () => {
    expect(podeMarcarLancamentoErp("aprovado")).toBe(true);
    expect(podeMarcarLancamentoErp("enviado")).toBe(false);
    expect(podeMarcarLancamentoErp("rascunho")).toBe(false);
  });
});
