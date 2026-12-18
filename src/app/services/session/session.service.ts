import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, finalize, map, of, shareReplay, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { CARGOS, Cargo, SERVICO_IDS, SessaoRes, ServicoId } from '../../types/auth/SessaoRes.interface';

export type StatusSessao = 'nao-carregada' | 'carregando' | 'pronta' | 'anonima' | 'erro';

/**
 * Valida o corpo de `GET /auth/me` na borda da rede (P-501).
 * Cargo desconhecido ou campos obrigatórios ausentes invalidam a sessão;
 * IDs de serviço desconhecidos são descartados.
 */
export function normalizarSessao(corpo: unknown): SessaoRes | null {
  if (!corpo || typeof corpo !== 'object') return null;
  const bruto = corpo as Record<string, unknown>;

  const role = bruto['role'];
  if (typeof role !== 'string' || !CARGOS.includes(role as Cargo)) return null;
  if (typeof bruto['email'] !== 'string' || typeof bruto['name'] !== 'string') return null;

  const servicosBrutos = Array.isArray(bruto['servicos']) ? bruto['servicos'] : [];
  const servicos = servicosBrutos.filter(
    (id, i, lista): id is ServicoId =>
      typeof id === 'string' && SERVICO_IDS.includes(id as ServicoId) && lista.indexOf(id) === i
  );

  const codVendedor =
    role === 'VENDEDOR' && typeof bruto['codVendedor'] === 'string' ? bruto['codVendedor'] : null;

  return {
    name: bruto['name'] as string,
    email: bruto['email'] as string,
    role: role as Cargo,
    codVendedor,
    servicos
  };
}

/**
 * Fonte única da sessão do usuário no frontend (P-500).
 * O JWT vive só em cookie HttpOnly; cargo, e-mail e serviços vêm de `GET /auth/me`.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly meUrl = `${environment.apiUrl}/auth/me`;

  private readonly sessaoState = signal<SessaoRes | null>(null);
  private readonly statusState = signal<StatusSessao>('nao-carregada');
  private emAndamento$: Observable<SessaoRes | null> | null = null;

  readonly sessao = this.sessaoState.asReadonly();
  readonly status = this.statusState.asReadonly();
  readonly autenticado = computed(() => this.sessaoState() !== null);
  readonly carregando = computed(() => this.statusState() === 'carregando');
  readonly cargo = computed<Cargo | null>(() => this.sessaoState()?.role ?? null);
  readonly email = computed<string | null>(() => this.sessaoState()?.email ?? null);
  readonly nome = computed<string | null>(() => this.sessaoState()?.name ?? null);
  readonly codVendedor = computed<string | null>(() => this.sessaoState()?.codVendedor ?? null);
  readonly servicos = computed<ServicoId[]>(() => this.sessaoState()?.servicos ?? []);

  /**
   * Busca a sessão. Reaproveita a sessão já carregada (salvo `forcar`) e
   * compartilha a requisição entre chamadas simultâneas. Nunca emite erro:
   * sem sessão válida, emite `null`.
   */
  carregar(forcar = false): Observable<SessaoRes | null> {
    if (!forcar && this.statusState() === 'pronta') {
      return of(this.sessaoState());
    }
    if (this.emAndamento$) {
      return this.emAndamento$;
    }

    this.statusState.set('carregando');
    this.emAndamento$ = this.http.get<unknown>(this.meUrl).pipe(
      map(normalizarSessao),
      tap((sessao) => {
        this.sessaoState.set(sessao);
        this.statusState.set(sessao ? 'pronta' : 'anonima');
      }),
      catchError((err: HttpErrorResponse) => {
        this.sessaoState.set(null);
        this.statusState.set(err.status === 401 || err.status === 403 ? 'anonima' : 'erro');
        return of(null);
      }),
      finalize(() => (this.emAndamento$ = null)),
      shareReplay({ bufferSize: 1, refCount: false })
    );
    return this.emAndamento$;
  }

  possuiServico(id: ServicoId): boolean {
    return this.servicos().includes(id);
  }

  limpar(): void {
    this.sessaoState.set(null);
    this.statusState.set('anonima');
  }
}
