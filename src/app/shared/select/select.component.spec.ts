import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SelectComponent } from './select.component';

describe('SelectComponent', () => {
  let component: SelectComponent;
  let fixture: ComponentFixture<SelectComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ 
      imports: [SelectComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SelectComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('id', 'test-select');
    fixture.componentRef.setInput('options', ['Op1', 'Op2', 'Op3']);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should write value and normalize nullish values', () => {
    component.writeValue('Op1');
    fixture.detectChanges();
    expect(component.value()).toBe('Op1');
    expect(fixture.nativeElement.querySelector('.selected-value').textContent.trim()).toBe('Op1');

    component.writeValue(null);
    fixture.detectChanges();
    expect(component.value()).toBe('');
    expect(fixture.nativeElement.querySelector('.selected-value').textContent.trim()).toBe('Selecione uma opção');
  });

  it('should register on change and on touched', () => {
    const fn = () => {};
    component.registerOnChange(fn);
    component.registerOnTouched(fn);
    expect(component.onChange).toBe(fn);
    expect(component.onTouched).toBe(fn);
  });

  it('should toggle open', () => {
    const event = new Event('click');
    expect(component.isOpen()).toBeFalse();
    component.toggleOpen(event);
    expect(component.isOpen()).toBeTrue();
    component.toggleOpen(event);
    expect(component.isOpen()).toBeFalse();
  });

  it('should filter options on search', () => {
    const event = { target: { value: 'Op2' } } as unknown as Event;
    component.onSearch(event);
    expect(component.searchTerm()).toBe('Op2');
    expect(component.filteredOptions()).toEqual(['Op2']);
  });

  it('should select option and update rendered label', () => {
    const event = new Event('click');
    spyOn(event, 'stopPropagation');
    let emittedValue = '';
    component.registerOnChange((val: string) => (emittedValue = val));

    component.selectOption('Op2', event);
    fixture.detectChanges();

    expect(component.value()).toBe('Op2');
    expect(emittedValue).toBe('Op2');
    expect(component.isOpen()).toBeFalse();
    expect(event.stopPropagation).toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.selected-value').textContent.trim()).toBe('Op2');
  });

  it('should handle duplicate options without throwing and update DOM on click', () => {
    fixture.componentRef.setInput('options', ['Dup', 'Dup', 'Unica']);
    fixture.detectChanges();

    const wrapper: HTMLElement = fixture.nativeElement.querySelector('.select-wrapper');
    wrapper.click();
    fixture.detectChanges();

    const options: NodeListOf<HTMLElement> = fixture.nativeElement.querySelectorAll('.option:not(.placeholder-option)');
    expect(options.length).toBe(3);
    options[2].click();
    fixture.detectChanges();

    expect(component.value()).toBe('Unica');
    expect(component.isOpen()).toBeFalse();
    expect(fixture.nativeElement.querySelector('.selected-value').textContent.trim()).toBe('Unica');
  });

  it('should not open or select when disabled', () => {
    component.setDisabledState(true);
    fixture.detectChanges();

    component.toggleOpen(new Event('click'));
    expect(component.isOpen()).toBeFalse();

    component.selectOption('Op1', new Event('click'));
    expect(component.value()).toBe('');
  });
});
