import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { ServicoId } from '../../../../types/auth/SessaoRes.interface';
import { AdminTab } from '../admin-nav/admin-nav.component';
import { environment } from '../../../../../environments/environment';
import { CardHub, montarCardsDoHub } from './hub-servicos.model';

/**
 * Aba "Serviços" do painel (P-503): cards gerados de `servicos[]` de `GET /auth/me`.
 * Externos abrem em nova aba; internos selecionam a aba existente do painel.
 */
@Component({
  selector: 'app-hub-servicos',
  standalone: true,
  templateUrl: './hub-servicos.component.html',
  styleUrl: './hub-servicos.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HubServicosComponent {
  servicos = input.required<readonly ServicoId[]>();
  cargo = input<string | null>(null);
  carregando = input<boolean>(false);
  erro = input<boolean>(false);

  abrirAba = output<AdminTab>();
  tentarNovamente = output<void>();

  readonly skeletons = [1, 2, 3];

  readonly cards = computed<CardHub[]>(() =>
    montarCardsDoHub(this.servicos(), environment.servicosExternos, this.cargo())
  );
  readonly externos = computed(() => this.cards().filter((c) => c.tipo === 'externo'));
  readonly internos = computed(() => this.cards().filter((c) => c.tipo === 'interno'));
}
