import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { SelectorLineasComponent } from './selector-lineas.component';

@Component({
  standalone: true,
  imports: [FormsModule, SelectorLineasComponent],
  template: `<app-selector-lineas [(ngModel)]="lineas" [opciones]="opciones" [requerido]="requerido" [mostrarError]="error"></app-selector-lineas>`,
})
class AnfitrionComponent {
  opciones = ['Actividad física musicalizada', 'Ajedrez', 'Judo'];
  lineas: string[] = [];
  requerido = true;
  error = false;
}

describe('SelectorLineasComponent', () => {
  let fixture: ComponentFixture<AnfitrionComponent>;
  let anfitrion: AnfitrionComponent;
  let el: HTMLElement;

  const casillas = () => Array.from(el.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
  const contador = () => el.querySelector('output.sel-contador')!.textContent!.trim();
  async function estabilizar() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AnfitrionComponent, NoopAnimationsModule] }).compileComponents();
    fixture = TestBed.createComponent(AnfitrionComponent);
    anfitrion = fixture.componentInstance;
    el = fixture.nativeElement;
    await estabilizar();
  });

  describe('contador', () => {
    it('empieza en "0 seleccionadas"', () => {
      expect(contador()).toBe('0 seleccionadas');
    });

    it('usa el singular con una y el plural con varias', async () => {
      casillas()[1].click();
      await estabilizar();
      expect(contador()).toBe('1 seleccionada');
      casillas()[2].click();
      await estabilizar();
      expect(contador()).toBe('2 seleccionadas');
    });

    it('refleja el valor que llega desde el formulario', async () => {
      anfitrion.lineas = ['Ajedrez', 'Judo'];
      await estabilizar();
      expect(contador()).toBe('2 seleccionadas');
      expect(casillas().map(c => c.checked)).toEqual([false, true, true]);
    });

    it('es un dato informativo: no es una casilla ni un chip marcado', () => {
      const c = el.querySelector('.sel-contador')!;
      expect(c.closest('.sel-chip')).toBeNull();
      expect(c.querySelector('input')).toBeNull();
    });
  });

  describe('selección', () => {
    it('marcar y desmarcar actualiza el valor del formulario', async () => {
      casillas()[0].click();
      casillas()[2].click();
      await estabilizar();
      expect(anfitrion.lineas).toEqual(['Actividad física musicalizada', 'Judo']);
      casillas()[0].click();
      await estabilizar();
      expect(anfitrion.lineas).toEqual(['Judo']);
    });

    it('muestra "+" sin marcar y el check al marcar', async () => {
      const iconos = () => Array.from(el.querySelectorAll('.sel-chip mat-icon')).map(i => i.textContent!.trim());
      expect(iconos()).toEqual(['add', 'add', 'add']);
      casillas()[1].click();
      await estabilizar();
      expect(iconos()).toEqual(['add', 'check', 'add']);
      expect(el.querySelectorAll('.sel-chip.marcado').length).toBe(1);
    });

    it('no altera el valor recibido', async () => {
      const original = ['Judo'];
      anfitrion.lineas = original;
      await estabilizar();
      casillas()[1].click();
      await estabilizar();
      expect(original).toEqual(['Judo']);
    });
  });

  describe('estado de error', () => {
    it('sin error no hay mensaje ni borde rojo', () => {
      expect(el.querySelector('[role="alert"]')).toBeNull();
      expect(el.querySelector('.sel-contenedor.con-error')).toBeNull();
    });

    it('con error muestra el mensaje con role="alert" y marca el contenedor', async () => {
      anfitrion.error = true;
      await estabilizar();
      const alerta = el.querySelector('[role="alert"]')!;
      expect(alerta.textContent).toContain('Seleccione al menos una línea');
      expect(alerta.querySelector('mat-icon')!.textContent!.trim()).toBe('error_outline');
      expect(el.querySelector('.sel-contenedor.con-error')).not.toBeNull();
    });

    it('con error las casillas quedan invalidadas y el grupo se describe con el mensaje', async () => {
      anfitrion.error = true;
      await estabilizar();
      const alerta = el.querySelector('[role="alert"]')!;
      expect(casillas().every(c => c.getAttribute('aria-invalid') === 'true')).toBeTrue();
      expect(el.querySelector('[role="group"]')!.getAttribute('aria-describedby')).toContain(alerta.id);
    });
  });

  describe('accesibilidad básica', () => {
    it('expone un grupo con etiqueta que apunta al título', () => {
      const grupo = el.querySelector('[role="group"]')!;
      const titulo = el.querySelector(`#${grupo.getAttribute('aria-labelledby')}`)!;
      expect(titulo.textContent!.trim()).toBe('Líneas deportivas');
    });

    it('cada línea es una casilla con nombre accesible (label) y se opera con teclado nativo', () => {
      expect(casillas().length).toBe(3);
      casillas().forEach((c, i) => {
        expect(c.closest('label')!.textContent).toContain(anfitrion.opciones[i]);
        expect(c.tabIndex).toBe(0);
      });
    });

    it('el área táctil de cada chip mide al menos 40 px de alto', () => {
      el.querySelectorAll('.sel-chip').forEach(chip => {
        expect(chip.getBoundingClientRect().height).toBeGreaterThanOrEqual(40);
      });
    });

    it('el texto de ayuda se asocia al grupo', () => {
      const grupo = el.querySelector('[role="group"]')!;
      const ayuda = el.querySelector(`#${grupo.getAttribute('aria-describedby')!.split(' ')[0]}`)!;
      expect(ayuda.textContent).toContain('Seleccione las líneas que este instructor puede dictar.');
    });

    it('el texto "Debe elegir al menos una" solo aparece cuando la selección es obligatoria', async () => {
      expect(el.textContent).toContain('Debe elegir al menos una.');
      anfitrion.requerido = false;
      await estabilizar();
      expect(el.textContent).not.toContain('Debe elegir al menos una.');
    });
  });
});
