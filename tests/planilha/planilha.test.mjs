// Script da planilha. Para rodar: node --test tests/planilha.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { instalar } from "./google_falso.mjs";

const sugestao = { id: "a1", bairro: "Água Verde", endereco: " Rua das Flores, 100 ", motivo: "Sem sombra" };

test("grava a sugestão com cabeçalho, no formato que a planilha já usa", () => {
  const google = instalar();
  assert.deepEqual(google.receber(sugestao), { ok: true });
  assert.deepEqual(google.linhas, [
    ["Data e hora", "Bairro", "Endereço", "Motivo"],
    ["24/12/2026 10:45", "ÁGUA VERDE", "Rua das Flores, 100", "Sem sombra"],
  ]);
});

test("não repete o cabeçalho numa planilha em uso", () => {
  const google = instalar({ linhas: [["Data e hora"], ["antiga"]] });
  google.receber(sugestao);
  assert.equal(google.linhas.length, 3);
});

test("um = digitado não vira fórmula", () => {
  const google = instalar();
  google.receber({ ...sugestao, endereco: "=IMPORTXML(1)", motivo: "'=1+1" });
  assert.deepEqual(google.linhas[1].slice(2), ["=IMPORTXML(1)", "'=1+1"]);
});

test("a mesma sugestão reenviada só é gravada uma vez", () => {
  const google = instalar();
  google.receber(sugestao);
  assert.deepEqual(google.receber(sugestao), { ok: true });
  google.receber({ ...sugestao, id: "b2" });
  assert.equal(google.linhas.length, 3);
});

test("recusa o que está incompleto ou malformado, sem gravar", () => {
  const google = instalar();
  assert.equal(google.receber({ ...sugestao, endereco: "  " }).erro, "incompleto");
  assert.equal(google.receber({ endereco: "Rua X, 1" }).erro, "incompleto");
  assert.equal(google.receber("null").erro, "incompleto");
  assert.equal(google.receber("isto não é JSON").erro, "formato");
  assert.equal(google.linhas.length, 0);
});

test("corta textos longos demais", () => {
  const google = instalar();
  google.receber({ ...sugestao, endereco: "x".repeat(5000), motivo: "y".repeat(5000) });
  assert.deepEqual(google.linhas[1].slice(2).map((t) => t.length), [200, 1000]);
});

test("para de gravar depois de 300 sugestões na mesma hora", () => {
  const google = instalar();
  for (let i = 0; i < 300; i++) google.receber({ ...sugestao, id: `n${i}` });
  assert.equal(google.receber({ ...sugestao, id: "a mais" }).erro, "limite");
  assert.equal(google.linhas.length, 301);
});

test("só diz que deu certo quando gravou, e sempre solta a trava", () => {
  const quebrada = instalar({ quebrada: true });
  assert.deepEqual(quebrada.receber(sugestao), { ok: false, erro: "falha" });
  assert.equal(quebrada.solturas(), 1);
  assert.equal(instalar({ travada: true }).receber(sugestao).erro, "ocupado");
});

test("abrir o endereço no navegador confirma que está no ar", () => {
  assert.equal(instalar().abrir().ok, true);
});
