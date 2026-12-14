import { ServicoExternoId } from '../../views/admin/components/hub-servicos/hub-servicos.model';

export const TAMANHO_MAXIMO_RETORNO = 2048;

export interface RetornoPermitido {
  servico: ServicoExternoId;
  /** Origem exata (esquema + host + porta), ex.: `https://dashboard.fitoherb.com.br`. */
  origem: string;
}

export interface ConfigRetorno {
  /** `true` em produção/QA: só `https:`. Em dev, `http:` só para as origens listadas. */
  somenteHttps: boolean;
  retornosPermitidos: readonly RetornoPermitido[];
}

export interface RetornoValido {
  url: string;
  servico: ServicoExternoId;
}

/** Espaços, caracteres de controle e barra invertida não aparecem numa URL legítima de retorno. */
const CARACTERES_PROIBIDOS = /[\s\\\u0000-\u001f\u007f]/;
const ESQUEMA_ABSOLUTO = /^https?:\/\//i;

function origemNormalizada(origem: string): string | null {
  try {
    return new URL(origem).origin;
  } catch {
    return null;
  }
}

/**
 * P-504 / contrato auth-hub, seção 6. Valida o `?voltar=` do login (função pura).
 * Aceita só URL absoluta http(s) cuja origem esteja **exatamente** na allowlist do ambiente,
 * sem userinfo, com no máximo 2048 caracteres. Devolve caminho e query preservados e
 * o fragmento descartado; qualquer outra coisa devolve `null` (o login segue para o hub).
 */
export function validarRetorno(voltar: unknown, config: ConfigRetorno): RetornoValido | null {
  if (typeof voltar !== 'string' || voltar.length === 0 || voltar.length > TAMANHO_MAXIMO_RETORNO) {
    return null;
  }
  if (CARACTERES_PROIBIDOS.test(voltar) || !ESQUEMA_ABSOLUTO.test(voltar)) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(voltar);
  } catch {
    return null;
  }

  const protocolosAceitos = config.somenteHttps ? ['https:'] : ['https:', 'http:'];
  if (!protocolosAceitos.includes(url.protocol)) return null;
  if (url.username !== '' || url.password !== '') return null;

  const permitido = config.retornosPermitidos.find((r) => origemNormalizada(r.origem) === url.origin);
  if (!permitido) return null;

  return { url: `${url.origin}${url.pathname}${url.search}`, servico: permitido.servico };
}
