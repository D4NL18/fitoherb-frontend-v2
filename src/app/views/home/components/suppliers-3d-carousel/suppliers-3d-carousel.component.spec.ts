import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Suppliers3dCarouselComponent } from './suppliers-3d-carousel.component';
import { SupplierRes } from '../../../../types/suppliers/SupplierRes.interface';

describe('Suppliers3dCarouselComponent', () => {
  let component: Suppliers3dCarouselComponent;
  let fixture: ComponentFixture<Suppliers3dCarouselComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Suppliers3dCarouselComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Suppliers3dCarouselComponent);
    component = fixture.componentInstance;
  });

  it('should render all 40 suppliers on an elongated 3D oval keeping the 14-card reference width and front size', () => {
    // Arrange
    const mockSuppliers: SupplierRes[] = Array.from({ length: 40 }, (_, index) => ({
      name: `Fornecedor ${index + 1}`,
      slug: `fornecedor-${index + 1}`,
      imageUrl: '/assets/images/fitoherb-leaf-icon.png',
      createdAt: '2026-01-01',
      isHighlighted: false,
      count: 40 - index,
    }));

    fixture.componentRef.setInput('suppliers', mockSuppliers);
    fixture.detectChanges();

    // Act
    const stageEl = fixture.nativeElement.querySelector('.stage') as HTMLElement;
    spyOnProperty(stageEl, 'clientWidth', 'get').and.returnValue(1440);
    const internals = component as unknown as {
      layout: () => void;
      radius: number;
      extraDepth: number;
    };
    internals.layout();

    const cards = Array.from(fixture.nativeElement.querySelectorAll('.card')) as HTMLElement[];
    const widthVar = parseInt((fixture.nativeElement as HTMLElement).style.getPropertyValue('--w'), 10);

    // Assert: todos os 40 cards renderizados, card mantém tamanho grande de referência e profundidade cresce
    expect(cards.length).toBe(40);
    expect(widthVar).toBeGreaterThanOrEqual(250);
    expect(internals.extraDepth).toBeGreaterThan(0);

    // Card central na frente (z = 0, rotY = 0) e cards de fundo mais profundos que -2*radius
    expect(cards[0].style.transform).toContain('translate3d(0px, 0px, 0px)');
    const backCardTransform = cards[20].style.transform;
    const zMatch = backCardTransform.match(/translate3d\([^,]+,\s*[^,]+,\s*(-?\d+(?:\.\d+)?)px\)/);
    expect(zMatch).toBeTruthy();
    expect(parseFloat(zMatch![1])).toBeLessThan(-2 * internals.radius);
  });
});
