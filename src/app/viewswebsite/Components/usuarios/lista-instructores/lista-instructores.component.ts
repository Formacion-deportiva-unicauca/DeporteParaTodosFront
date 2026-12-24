import { AfterViewInit, Component, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { SidenavComponent } from '../../../pages/sidenav/sidenav.component';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { NotificacionService } from 'src/app/shared/notificacion/notificacion.service';
import { FormsModule } from '@angular/forms';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { Subscription, distinctUntilChanged } from 'rxjs';
import { InstructorDTO } from 'src/app/Models/DTOs/instructor-dto';
import { InstructorServisce } from 'src/app/services/instructor.service';
import { PerfilService } from 'src/app/services/perfil.service';
import { FormInscripcionesComponent } from '../form-inscripciones/form-inscripciones.component';
import { DialogComponent } from '../../dialog/dialog.component';
import { FormInstructorComponent, ResultadoFormInstructor } from '../form-instructor/form-instructor.component';
import { FormProrrogaRegistroComponent, InstructorElegido, ResultadoFormProrrogaRegistro } from '../form-prorroga-registro/form-prorroga-registro.component';
import { PlazoCargaDTO } from 'src/app/Models/DTOs/plazo-carga-dto';
import { iconoReporte, textoAvisoReportes, textoReporte } from 'src/app/shared/plazo-carga.util';
import { textoResultadoProrroga } from 'src/app/shared/prorroga-registro.util';

@Component({
  selector: 'app-lista-instructores',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    MatCheckboxModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatButtonModule,
    SidenavComponent,
    MatDialogModule,
    MatSnackBarModule,
    FormsModule,
    RouterLink,
  ],
  templateUrl: './lista-instructores.component.html',
  styleUrls: ['./lista-instructores.component.css'],
})
export class ListaInstructoresComponent implements OnInit, AfterViewInit, OnDestroy {

  instructores: InstructorDTO[] = [];
  dataSource = new MatTableDataSource<InstructorDTO>([]);
  filtro = '';
  @ViewChild(MatSort) sort!: MatSort;
  perfil: string = '';

  isButtonEnabled = false;
  checked = false;
  private readonly columnasBase = ['Identificacion', 'Nombre', 'Correo', 'Lineas', 'Acciones'];
  private readonly columnasCoordinador = ['Seleccion', 'Identificacion', 'Nombre', 'Correo', 'Lineas', 'Reporte', 'Acciones'];
  displayedColumns: string[] = this.columnasBase;

  // Plazos de carga por instructor (solo Coordinador), unidos a la lista por idInstructor.
  plazos = new Map<string, PlazoCargaDTO>();
  cargandoPlazos = false;
  errorPlazos = false;

  readonly textoReporte = textoReporte;
  readonly iconoReporte = iconoReporte;

  // Selección para asignar prórroga a varios instructores; se guarda por id, así sobrevive a filtros y orden.
  seleccionados = new Set<string>();

  private perfilSub: Subscription = Subscription.EMPTY;

  constructor(
    private dialog: MatDialog,
    private notificaciones: NotificacionService,
    private instructorservice: InstructorServisce,
    private perfilService: PerfilService,
    private router: Router,
  ) { }

  ngOnInit(): void {
    this.perfilSub = this.perfilService.perfil$.pipe(distinctUntilChanged()).subscribe(p => {
      this.perfil = p;
      // Guarda de rol: solo el Coordinador ve la columna y pide los plazos.
      this.displayedColumns = p === 'Coordinador' ? this.columnasCoordinador : this.columnasBase;
      if (p === 'Coordinador') {
        this.cargarPlazos();
      } else {
        this.plazos = new Map();
        this.cargandoPlazos = false;
        this.errorPlazos = false;
      }
    });
    // Coincidencia por subcadena en id, nombre o correo, sin mayúsculas ni tildes.
    this.dataSource.filterPredicate = (i, filtro) =>
      [i.id, i.nombre, i.correo].some(campo => this.normalizar(campo).includes(filtro));
    // Ordena también sin tildes ("Ándres" junto a la A).
    this.dataSource.sortingDataAccessor = (i, columna) => {
      switch (columna) {
        case 'Identificacion': return this.normalizar(i.id);
        case 'Nombre': return this.normalizar(i.nombre);
        case 'Correo': return this.normalizar(i.correo);
        default: return '';
      }
    };
    this.cargarInstructores();
  }

  ngAfterViewInit(): void {
    this.dataSource.sort = this.sort;
  }

  ngOnDestroy(): void {
    this.perfilSub.unsubscribe();
  }

  private cargarInstructores(): void {
    this.instructorservice.getInstructores().subscribe({
      next: (instructores: any) => {
        this.instructores = Array.isArray(instructores) ? instructores : [];
        // Reasignar los datos conserva el filtro y el orden vigentes (también tras eliminar).
        this.dataSource.data = this.instructores;
        // Se descartan los seleccionados que ya no están en la lista.
        this.seleccionados = new Set([...this.seleccionados].filter(id => this.instructores.some(i => i.id === id)));
      },
      error: () => {
        this.notificaciones.error('No se pudieron cargar los instructores', 'Revise su conexión e intente de nuevo.');
      },
    });
  }

  /** Petición independiente de la lista: si falla, la lista se ve igual con "—" y un aviso propio. */
  private cargarPlazos(): void {
    this.cargandoPlazos = true;
    this.errorPlazos = false;
    this.instructorservice.getPlazosCarga().subscribe({
      next: lista => {
        this.plazos = new Map((Array.isArray(lista) ? lista : []).map(p => [p.idInstructor, p] as [string, PlazoCargaDTO]));
        this.cargandoPlazos = false;
      },
      error: () => {
        this.plazos = new Map();
        this.cargandoPlazos = false;
        this.errorPlazos = true;
      },
    });
  }

  plazoDe(id: string): PlazoCargaDTO | undefined {
    return this.plazos.get(id);
  }

  /** Aviso sobre la tabla; los plazos de instructores que no están en la lista se ignoran. */
  get textoAviso(): string | null {
    if (this.perfil !== 'Coordinador' || this.cargandoPlazos || this.errorPlazos) return null;
    const delasFilas = this.instructores
      .map(i => this.plazos.get(i.id))
      .filter((p): p is PlazoCargaDTO => !!p);
    return textoAvisoReportes(delasFilas);
  }

  // ── Selección ─────────────────────────────────────────────────────────────

  estaSeleccionado(id: string): boolean {
    return this.seleccionados.has(id);
  }

  alternar(id: string, marcado: boolean): void {
    const copia = new Set(this.seleccionados);
    if (marcado) copia.add(id); else copia.delete(id);
    this.seleccionados = copia;
  }

  /** "Seleccionar todos" actúa solo sobre lo que muestra el filtro actual. */
  alternarTodos(marcado: boolean): void {
    const copia = new Set(this.seleccionados);
    this.dataSource.filteredData.forEach(i => { if (marcado) copia.add(i.id); else copia.delete(i.id); });
    this.seleccionados = copia;
  }

  get todosSeleccionados(): boolean {
    const filtrados = this.dataSource.filteredData;
    return filtrados.length > 0 && filtrados.every(i => this.seleccionados.has(i.id));
  }

  get algunosSeleccionados(): boolean {
    const filtrados = this.dataSource.filteredData;
    const n = filtrados.filter(i => this.seleccionados.has(i.id)).length;
    return n > 0 && n < filtrados.length;
  }

  /** Texto para la región aria-live del contador. */
  get textoSeleccion(): string {
    const n = this.seleccionados.size;
    if (n === 0) return 'Ningún instructor seleccionado';
    return `${n} ${n === 1 ? 'instructor seleccionado' : 'instructores seleccionados'}`;
  }

  limpiarSeleccion(): void {
    this.seleccionados = new Set();
  }

  // ── Prórroga de registro de asistencia ────────────────────────────────────

  asignarProrrogaSeleccionados(): void {
    this.abrirProrroga(this.instructores.filter(i => this.seleccionados.has(i.id)));
  }

  asignarProrrogaA(instructor: InstructorDTO): void {
    this.abrirProrroga([instructor]);
  }

  private abrirProrroga(instructores: InstructorDTO[]): void {
    if (instructores.length === 0) return;
    const elegidos: InstructorElegido[] = instructores.map(i => ({ id: i.id, nombre: i.nombre }));
    const dialogRef = this.dialog.open(FormProrrogaRegistroComponent, { data: { instructores: elegidos } });
    dialogRef.afterClosed().subscribe((resultado?: ResultadoFormProrrogaRegistro) => {
      if (!resultado) return;
      if ('yaNoExiste' in resultado) {
        // Nada se guardó: se recarga la lista (y se descartan de la selección los que ya no están).
        this.avisarInstructorInexistente();
        this.cargarInstructores();
        return;
      }
      // Se quitan de la selección solo los que se acaban de procesar.
      const copia = new Set(this.seleccionados);
      elegidos.forEach(i => copia.delete(i.id));
      this.seleccionados = copia;
      this.notificaciones.exito(textoResultadoProrroga(resultado));
    });
  }

  private normalizar(valor: string | null | undefined): string {
    return (valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  onFiltroChange(valor: string): void {
    this.filtro = valor;
    this.dataSource.filter = this.normalizar(valor);
  }

  limpiarBusqueda(): void {
    this.onFiltroChange('');
  }

  get sinCoincidencias(): boolean {
    return this.instructores.length > 0 && this.dataSource.filteredData.length === 0;
  }

  get hayFilas(): boolean {
    return this.dataSource.filteredData.length > 0;
  }

  /** Texto para la región aria-live: cantidad, sin coincidencias o lista vacía. */
  get textoEstado(): string {
    if (this.instructores.length === 0) return 'No hay instructores registrados';
    const n = this.dataSource.filteredData.length;
    if (n === 0) return 'Ningún instructor coincide con la búsqueda';
    return `${n} ${n === 1 ? 'instructor' : 'instructores'}`;
  }

  /** El texto de estado separado en cifra y resto, para resaltar la cifra sin cambiar lo que anuncia el lector de pantalla. */
  get partesEstado(): { cifra: string | null; resto: string } {
    const texto = this.textoEstado;
    const coincide = /^(\d+) (.+)$/.exec(texto);
    return coincide ? { cifra: coincide[1], resto: coincide[2] } : { cifra: null, resto: texto };
  }

  irAInicio(evento: Event): void {
    evento.preventDefault();
    void this.router.navigate(['/home']);
  }

  private avisarInstructorInexistente(): void {
    this.notificaciones.error('Instructor no encontrado', 'El instructor ya no existe; se actualizó la lista.');
  }

  registroInstructor() {
    const dialogRef = this.dialog.open(FormInscripcionesComponent, {
      data: { rol: 'Instructor' }
    });
    dialogRef.afterClosed().subscribe((resultado) => {
      if (resultado?.confirmacionCreacion) {
        this.cargarInstructores();
        this.notificaciones.exito('Instructor registrado', 'El instructor se registró y ya aparece en la lista.');
      }
    });
  }

  editarInstructor(instructor: InstructorDTO): void {
    const dialogRef = this.dialog.open(FormInstructorComponent, {
      data: { id: instructor.id, nombre: instructor.nombre, correo: instructor.correo, lineas: instructor.lineas }
    });
    dialogRef.afterClosed().subscribe((resultado?: ResultadoFormInstructor) => {
      if (!resultado) return;
      if ('yaNoExiste' in resultado) {
        this.avisarInstructorInexistente();
        this.cargarInstructores();
        return;
      }
      // Reemplazar la fila conserva el filtro y el orden vigentes (MatTableDataSource los reaplica).
      this.instructores = this.instructores.map(i => i.id === resultado.id ? { ...i, ...resultado } : i);
      this.dataSource.data = this.instructores;
      this.notificaciones.exito('Instructor actualizado', `Los cambios de ${instructor.nombre} se guardaron correctamente.`);
    });
  }

  onDelete(instructor: InstructorDTO): void {
    const dialogRef = this.dialog.open(DialogComponent, {
      data: {
        elemento: instructor.nombre,
        nombreElemento: instructor.nombre,
        tipoElemento: 'instructor',
        instructorId: instructor.id,
      }
    });
    dialogRef.afterClosed().subscribe((resultado) => {
      if (!resultado) return;
      if (resultado.confirmado) {
        this.cargarInstructores();
        this.notificaciones.exito('Instructor eliminado', `${instructor.nombre} ya no aparece en la lista.`);
      } else {
        const motivo = resultado.errorStatus === 409
          ? 'El instructor ya se encuentra eliminado.'
          : 'Ocurrió un error, intente de nuevo.';
        this.notificaciones.error('No se pudo eliminar el instructor', motivo);
      }
    });
  }
}
