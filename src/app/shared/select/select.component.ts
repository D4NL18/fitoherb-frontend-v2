import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  computed,
  forwardRef,
  inject,
  input,
  signal
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-select',
  standalone: true,
  imports: [ReactiveFormsModule],
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SelectComponent), multi: true }
  ],
  templateUrl: 'select.component.html',
  styleUrl: './select.component.scss'
})
export class SelectComponent implements ControlValueAccessor {
  private readonly el = inject(ElementRef);
  private readonly cdr = inject(ChangeDetectorRef);

  label = input<string>();
  id = input.required<string>();
  placeholder = input<string>('Selecione uma opção');
  options = input.required<string[]>();
  required = input<boolean>(false);
  errorMsg = input<string | null>(null);
  showError = input<boolean>(false);
  searchable = input<boolean>(false);

  value = signal<string>('');
  disabled = signal(false);
  isOpen = signal(false);
  searchTerm = signal('');

  filteredOptions = computed(() => {
    const term = this.searchTerm().toLowerCase();
    return this.options().filter((opt) => opt.toLowerCase().includes(term));
  });

  onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};

  @HostListener('document:click', ['$event'])
  onClickOutside(event: Event): void {
    if (!this.el.nativeElement.contains(event.target) && this.isOpen()) {
      this.isOpen.set(false);
      this.onTouched();
    }
  }

  writeValue(val: unknown): void {
    this.value.set(val == null ? '' : String(val));
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
    this.cdr.markForCheck();
  }

  toggleOpen(_event: Event): void {
    if (this.disabled()) return;
    const nextOpen = !this.isOpen();
    this.isOpen.set(nextOpen);
    if (nextOpen) {
      this.searchTerm.set(''); // reset search when opening
    } else {
      this.onTouched();
    }
  }

  onSearch(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  selectOption(opt: string, event: Event): void {
    event.stopPropagation();
    if (this.disabled()) return;
    this.value.set(opt);
    this.onChange(opt);
    this.isOpen.set(false);
    this.onTouched();
    this.cdr.markForCheck();
  }
}
