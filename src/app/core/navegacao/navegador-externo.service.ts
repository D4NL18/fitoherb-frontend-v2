import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';

/** Navegação para fora do SPA na mesma aba (isolada para permitir mock nos testes). */
@Injectable({ providedIn: 'root' })
export class NavegadorExterno {
  private readonly document = inject(DOCUMENT);

  irPara(url: string): void {
    this.document.location.assign(url);
  }
}
