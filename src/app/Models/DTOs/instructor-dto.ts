export interface PerfilInstructor {
    id: string;
    nombre: string;
    correo: string;
    imagen: number;
    tipoId: string;
    sexo: string;
    rol: string | null;
    lineas?: string[];
}

export interface InstructorDTO {
    id: string;
    nombre: string;
    correo: string;
    sexo: string;
    /** Líneas deportivas que puede dictar (ausente o vacío = sin línea). */
    lineas?: string[];
}