import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { HomeComponent } from './home.component';
import { SuppliersService } from '../../services/suppliers/suppliers.service';
import { ProductCategoriesService } from '../../services/product-categories/product-categories.service';
import { SupplierRes } from '../../types/suppliers/SupplierRes.interface';

describe('HomeComponent', () => {
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;
  let suppliersSignal: ReturnType<typeof signal<SupplierRes[]>>;

  beforeEach(async () => {
    suppliersSignal = signal<SupplierRes[]>([]);

    const suppliersServiceMock = {
      suppliers: suppliersSignal.asReadonly(),
      getAll: jasmine.createSpy('getAll'),
    };

    const productCategoriesServiceMock = {
      productCategories: signal([]).asReadonly(),
      getAll: jasmine.createSpy('getAll'),
    };

    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SuppliersService, useValue: suppliersServiceMock },
        { provide: ProductCategoriesService, useValue: productCategoriesServiceMock },
      ],
      imports: [HomeComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should return all suppliers without slicing at 14, sorted by count descending and preserving image fallback', () => {
    // Arrange
    const mockSuppliers: SupplierRes[] = [
      { name: 'Fornecedor Zero A', slug: 'fornecedor-zero-a', imageUrl: '', createdAt: '2026-01-01', isHighlighted: false, count: 0 },
      { name: 'Fornecedor 10', slug: 'fornecedor-10', imageUrl: 'https://cdn.example.com/s10.png', createdAt: '2026-01-02', isHighlighted: true, count: 10 },
      { name: 'Fornecedor Zero B', slug: 'fornecedor-zero-b', imageUrl: '', createdAt: '2026-01-03', isHighlighted: false, count: 0 },
      { name: 'Fornecedor 50', slug: 'fornecedor-50', imageUrl: 'https://cdn.example.com/s50.png', createdAt: '2026-01-04', isHighlighted: true, count: 50 },
      { name: 'Fornecedor 05', slug: 'fornecedor-05', imageUrl: '/assets/images/s05.png', createdAt: '2026-01-05', isHighlighted: false, count: 5 },
      { name: 'Fornecedor 30', slug: 'fornecedor-30', imageUrl: 'https://cdn.example.com/s30.png', createdAt: '2026-01-06', isHighlighted: true, count: 30 },
      { name: 'Fornecedor 01', slug: 'fornecedor-01', imageUrl: '', createdAt: '2026-01-07', isHighlighted: false, count: 1 },
      { name: 'Fornecedor 20', slug: 'fornecedor-20', imageUrl: 'https://cdn.example.com/s20.png', createdAt: '2026-01-08', isHighlighted: false, count: 20 },
      { name: 'Fornecedor 15', slug: 'fornecedor-15', imageUrl: 'https://cdn.example.com/s15.png', createdAt: '2026-01-09', isHighlighted: false, count: 15 },
      { name: 'Fornecedor 40', slug: 'fornecedor-40', imageUrl: 'https://cdn.example.com/s40.png', createdAt: '2026-01-10', isHighlighted: true, count: 40 },
      { name: 'Fornecedor 08', slug: 'fornecedor-08', imageUrl: '', createdAt: '2026-01-11', isHighlighted: false, count: 8 },
      { name: 'Fornecedor 12', slug: 'fornecedor-12', imageUrl: 'https://cdn.example.com/s12.png', createdAt: '2026-01-12', isHighlighted: false, count: 12 },
      { name: 'Fornecedor 25', slug: 'fornecedor-25', imageUrl: 'https://cdn.example.com/s25.png', createdAt: '2026-01-13', isHighlighted: false, count: 25 },
      { name: 'Fornecedor 03', slug: 'fornecedor-03', imageUrl: '', createdAt: '2026-01-14', isHighlighted: false, count: 3 },
      { name: 'Fornecedor 18', slug: 'fornecedor-18', imageUrl: 'https://cdn.example.com/s18.png', createdAt: '2026-01-15', isHighlighted: false, count: 18 },
      { name: 'Fornecedor 02', slug: 'fornecedor-02', imageUrl: 'https://cdn.example.com/s02.png', createdAt: '2026-01-16', isHighlighted: false, count: 2 },
      { name: 'Fornecedor Zero C', slug: 'fornecedor-zero-c', imageUrl: 'https://cdn.example.com/zero-c.png', createdAt: '2026-01-17', isHighlighted: false, count: 0 },
      { name: 'Fornecedor 35', slug: 'fornecedor-35', imageUrl: '', createdAt: '2026-01-18', isHighlighted: false, count: 35 },
    ];
    suppliersSignal.set(mockSuppliers);

    // Act
    const result = component.featuredSuppliers();

    // Assert
    expect(result.length).toBe(18);
    expect(result[0].slug).toBe('fornecedor-50');
    expect(result[1].slug).toBe('fornecedor-40');

    for (let i = 1; i < result.length; i++) {
      expect(result[i - 1].count).toBeGreaterThanOrEqual(result[i].count);
    }

    const zeroCountSlugs = result.filter(s => s.count === 0).map(s => s.slug);
    expect(zeroCountSlugs).toContain('fornecedor-zero-a');
    expect(zeroCountSlugs).toContain('fornecedor-zero-b');
    expect(zeroCountSlugs).toContain('fornecedor-zero-c');

    const supplierWithoutImage = result.find(s => s.slug === 'fornecedor-35');
    expect(supplierWithoutImage?.imageUrl).toBe('/assets/images/fitoherb-leaf-icon.png');

    const supplierZeroWithoutImage = result.find(s => s.slug === 'fornecedor-zero-a');
    expect(supplierZeroWithoutImage?.imageUrl).toBe('/assets/images/fitoherb-leaf-icon.png');

    const supplierWithHttpImage = result.find(s => s.slug === 'fornecedor-50');
    expect(supplierWithHttpImage?.imageUrl).toBe('https://cdn.example.com/s50.png');

    const supplierWithAssetImage = result.find(s => s.slug === 'fornecedor-05');
    expect(supplierWithAssetImage?.imageUrl).toBe('/assets/images/s05.png');
  });
});
