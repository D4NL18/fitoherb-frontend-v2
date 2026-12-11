import { CHAVE_RETORNO_RECENTE, JANELA_ANTI_LOOP_MS, detectarLoopDeRetorno } from './anti-loop-retorno';

describe('detectarLoopDeRetorno (P-504, F-03)', () => {
  let armazenamento: Storage;
  const url = 'https://dashboard.fitoherb.com.br/financeiro?mes=2026-11';

  beforeEach(() => {
    armazenamento = window.sessionStorage;
    armazenamento.removeItem(CHAVE_RETORNO_RECENTE);
  });
  afterEach(() => armazenamento.removeItem(CHAVE_RETORNO_RECENTE));

  it('primeiro redirect não é loop e registra só {voltar, ts}', () => {
    expect(detectarLoopDeRetorno(armazenamento, url, 1_000)).toBeFalse();
    expect(JSON.parse(armazenamento.getItem(CHAVE_RETORNO_RECENTE)!)).toEqual({ voltar: url, ts: 1_000 });
  });

  it('o mesmo voltar dentro de 30 s é loop e limpa o registro', () => {
    detectarLoopDeRetorno(armazenamento, url, 1_000);
    expect(detectarLoopDeRetorno(armazenamento, url, 1_000 + JANELA_ANTI_LOOP_MS - 1)).toBeTrue();
    expect(armazenamento.getItem(CHAVE_RETORNO_RECENTE)).toBeNull();
  });

  it('depois de 30 s não é loop', () => {
    detectarLoopDeRetorno(armazenamento, url, 1_000);
    expect(detectarLoopDeRetorno(armazenamento, url, 1_000 + JANELA_ANTI_LOOP_MS)).toBeFalse();
  });

  it('outro voltar não é loop', () => {
    detectarLoopDeRetorno(armazenamento, url, 1_000);
    expect(detectarLoopDeRetorno(armazenamento, 'https://catalogo.fitoherb.com.br/', 2_000)).toBeFalse();
  });

  it('registro corrompido ou storage indisponível não bloqueiam o redirect', () => {
    armazenamento.setItem(CHAVE_RETORNO_RECENTE, '{x');
    expect(detectarLoopDeRetorno(armazenamento, url, 1_000)).toBeFalse();
    const quebrado = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); }, removeItem: () => undefined } as unknown as Storage;
    expect(detectarLoopDeRetorno(quebrado, url, 1_000)).toBeFalse();
    expect(detectarLoopDeRetorno(null, url, 1_000)).toBeFalse();
  });
});
