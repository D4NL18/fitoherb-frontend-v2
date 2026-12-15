import { ConfigRetorno, TAMANHO_MAXIMO_RETORNO, validarRetorno } from './validar-retorno';

const PROD: ConfigRetorno = {
  somenteHttps: true,
  retornosPermitidos: [
    { servico: 'DASHBOARD', origem: 'https://dashboard.fitoherb.com.br' },
    { servico: 'CATALOGO', origem: 'https://catalogo.fitoherb.com.br' },
    { servico: 'VENDEDOR', origem: 'https://vendedor.fitoherb.com.br' }
  ]
};

const DEV: ConfigRetorno = {
  somenteHttps: false,
  retornosPermitidos: [
    { servico: 'DASHBOARD', origem: 'http://localhost:4201' },
    { servico: 'CATALOGO', origem: 'http://localhost:4202' }
  ]
};

describe('validarRetorno (P-504)', () => {
  describe('válidos', () => {
    it('aceita host da allowlist preservando caminho e query', () => {
      expect(validarRetorno('https://dashboard.fitoherb.com.br/financeiro?mes=2026-11', PROD)).toEqual({
        url: 'https://dashboard.fitoherb.com.br/financeiro?mes=2026-11',
        servico: 'DASHBOARD'
      });
    });

    it('aceita a raiz de cada serviço', () => {
      expect(validarRetorno('https://catalogo.fitoherb.com.br', PROD)?.servico).toBe('CATALOGO');
      expect(validarRetorno('https://vendedor.fitoherb.com.br/', PROD)?.url).toBe('https://vendedor.fitoherb.com.br/');
    });

    it('descarta o fragmento', () => {
      expect(validarRetorno('https://catalogo.fitoherb.com.br/edicoes/12?x=1#topo', PROD)?.url).toBe(
        'https://catalogo.fitoherb.com.br/edicoes/12?x=1'
      );
    });

    it('aceita porta padrão explícita (mesma origem)', () => {
      expect(validarRetorno('https://dashboard.fitoherb.com.br:443/a', PROD)?.url).toBe('https://dashboard.fitoherb.com.br/a');
    });

    it('em dev aceita http://localhost nas portas listadas', () => {
      expect(validarRetorno('http://localhost:4201/vendas?ano=2026', DEV)).toEqual({
        url: 'http://localhost:4201/vendas?ano=2026',
        servico: 'DASHBOARD'
      });
    });
  });

  describe('inválidos', () => {
    const invalidos: [string, unknown, ConfigRetorno?][] = [
      ['vazio', ''],
      ['nulo', null],
      ['não-string', 42],
      ['outro host', 'https://evil.com/'],
      ['domínio-pai sem subdomínio da lista', 'https://fitoherb.com.br/admin'],
      ['sufixo enganoso', 'https://dashboard.fitoherb.com.br.evil.com/'],
      ['prefixo enganoso', 'https://evildashboard.fitoherb.com.br/'],
      ['subdomínio extra', 'https://a.dashboard.fitoherb.com.br/'],
      ['URL relativa ao protocolo', '//evil.com'],
      ['//host da allowlist sem esquema', '//dashboard.fitoherb.com.br/x'],
      ['caminho relativo', '/admin'],
      ['javascript:', 'javascript:alert(1)'],
      ['JavaScript: com maiúsculas', 'JaVaScRiPt:alert(document.cookie)'],
      ['data:', 'data:text/html,<script>alert(1)</script>'],
      ['userinfo', 'https://user@dashboard.fitoherb.com.br/'],
      ['userinfo com senha', 'https://user:pw@dashboard.fitoherb.com.br/'],
      ['userinfo apontando para outro host', 'https://dashboard.fitoherb.com.br@evil.com/'],
      ['http em produção', 'http://dashboard.fitoherb.com.br/'],
      ['porta fora da lista', 'https://dashboard.fitoherb.com.br:8443/'],
      ['barra invertida', 'https:\\\\evil.com\\dashboard.fitoherb.com.br'],
      ['espaço/controle', 'https://dashboard.fitoherb.com.br/\n'],
      ['longa', 'https://dashboard.fitoherb.com.br/?q=' + 'a'.repeat(TAMANHO_MAXIMO_RETORNO)],
      ['localhost em produção', 'http://localhost:4201/'],
      ['porta de localhost não listada em dev', 'http://localhost:9999/', DEV],
      ['https em localhost não listado em dev', 'https://localhost:4201/', DEV]
    ];

    for (const [nome, valor, config] of invalidos) {
      it(`rejeita ${nome}`, () => {
        expect(validarRetorno(valor, config ?? PROD)).toBeNull();
      });
    }

    it('rejeita tudo quando a allowlist está vazia (QA a confirmar)', () => {
      expect(validarRetorno('https://dashboard.fitoherb.com.br/', { somenteHttps: true, retornosPermitidos: [] })).toBeNull();
    });
  });

  it('aceita exatamente 2048 caracteres', () => {
    const base = 'https://dashboard.fitoherb.com.br/?q=';
    const url = base + 'a'.repeat(TAMANHO_MAXIMO_RETORNO - base.length);
    expect(url.length).toBe(TAMANHO_MAXIMO_RETORNO);
    expect(validarRetorno(url, PROD)?.url).toBe(url);
  });
});
