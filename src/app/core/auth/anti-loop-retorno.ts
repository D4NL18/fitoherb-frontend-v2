/** Chave em sessionStorage com o último retorno automático: só `{voltar, ts}`, nunca token. */
export const CHAVE_RETORNO_RECENTE = 'fitoherb_retorno_recente';
export const JANELA_ANTI_LOOP_MS = 30_000;

interface RetornoRecente {
  voltar: string;
  ts: number;
}

function lerRegistro(armazenamento: Storage): RetornoRecente | null {
  try {
    const bruto = armazenamento.getItem(CHAVE_RETORNO_RECENTE);
    if (!bruto) return null;
    const valor = JSON.parse(bruto) as Partial<RetornoRecente>;
    return typeof valor.voltar === 'string' && typeof valor.ts === 'number'
      ? { voltar: valor.voltar, ts: valor.ts }
      : null;
  } catch {
    return null;
  }
}

/**
 * P-504 / F-03: evita o loop serviço ↔ login quando o serviço recusa um cookie que a API aceita.
 * Devolve `true` se o mesmo `voltar` já foi usado num redirect automático há menos de 30 s
 * (e limpa o registro, para a próxima tentativa manual funcionar). Caso contrário, registra
 * `{voltar, ts}` e devolve `false`. Falhas do storage nunca bloqueiam o redirect.
 */
export function detectarLoopDeRetorno(armazenamento: Storage | null, voltar: string, agora: number): boolean {
  if (!armazenamento) return false;

  const anterior = lerRegistro(armazenamento);
  if (anterior && anterior.voltar === voltar && agora - anterior.ts >= 0 && agora - anterior.ts < JANELA_ANTI_LOOP_MS) {
    try {
      armazenamento.removeItem(CHAVE_RETORNO_RECENTE);
    } catch {
      /* storage indisponível: só não limpa */
    }
    return true;
  }

  try {
    armazenamento.setItem(CHAVE_RETORNO_RECENTE, JSON.stringify({ voltar, ts: agora }));
  } catch {
    /* storage indisponível (ex.: modo privado): segue sem proteção */
  }
  return false;
}
