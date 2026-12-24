// Roda planilha/Codigo.gs fora do Google, com uma planilha em memória.
import { readFileSync } from "node:fs";
import vm from "node:vm";

const CODIGO = readFileSync(new URL("../../planilha/Codigo.gs", import.meta.url), "utf8");

/** Uma célula como o Google a guarda: com apóstrofo na frente vira texto; com "=" vira fórmula. */
const guardar = (v) => (v.startsWith("'") ? v.slice(1) : v.startsWith("=") ? { formula: v } : v);

export function instalar({ linhas = [], travada = false, quebrada = false } = {}) {
  const memoria = new Map();
  const aba = {
    getLastRow: () => linhas.length,
    appendRow(valores) {
      if (quebrada) throw new Error("planilha fora do ar");
      linhas.push([...valores].map(guardar));
    },
  };
  let solturas = 0;
  const contexto = vm.createContext({
    console: { error() {} },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheets: () => [aba] }), flush() {} },
    LockService: { getScriptLock: () => ({ tryLock: () => !travada, releaseLock: () => { solturas++; } }) },
    CacheService: { getScriptCache: () => ({ get: (k) => memoria.get(k) ?? null, put: (k, v) => memoria.set(k, v) }) },
    Utilities: { formatDate: (_, __, formato) => (formato === "yyyyMMddHH" ? "2026122410" : "24/12/2026 10:45") },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (texto) => ({ setMimeType: () => texto }) },
  });
  vm.runInContext(CODIGO, contexto);
  return {
    linhas,
    solturas: () => solturas,
    receber: (corpo) => JSON.parse(contexto.doPost({ postData: { contents: typeof corpo === "string" ? corpo : JSON.stringify(corpo) } })),
    abrir: () => JSON.parse(contexto.doGet()),
  };
}
