import { formatDateAr, parseDateAr } from '@/core/date/dates';

export type Task = {
  id: string;
  titulo: string;
  /** Fecha ISO (AAAA-MM-DD). */
  fecha: string;
  hecha: boolean;
};

export type TaskInput = { titulo: string; fecha: string };

/** Lo que escribe la usuaria: título y fecha como texto (DD/MM/AAAA). */
export type TaskForm = { titulo: string; fecha: string };

export const MAX_TASK_TITLE = 200;

export type TaskBuildResult =
  { ok: true; input: TaskInput } | { ok: false; field: keyof TaskForm; message: string };

/** Formulario vacío para una tarea nueva (para hoy) o cargado con una tarea para editarla. */
export function taskToForm(task: Task | null, today: string): TaskForm {
  return task
    ? { titulo: task.titulo, fecha: formatDateAr(task.fecha) }
    : { titulo: '', fecha: formatDateAr(today) };
}

/**
 * Valida el formulario de una tarea: título obligatorio y fecha real que no sea anterior a hoy.
 * Al editar, `keepFecha` (la fecha guardada) se acepta aunque ya haya pasado: una tarea atrasada
 * se puede corregir sin obligar a cambiarle el día.
 */
export function buildTaskInput(form: TaskForm, today: string, keepFecha?: string): TaskBuildResult {
  const titulo = form.titulo.trim();
  if (titulo === '') {
    return { ok: false, field: 'titulo', message: 'Escribí qué tenés que hacer.' };
  }
  if (titulo.length > MAX_TASK_TITLE) {
    return {
      ok: false,
      field: 'titulo',
      message: `El texto es muy largo (máximo ${MAX_TASK_TITLE} caracteres).`,
    };
  }
  const fecha = parseDateAr(form.fecha);
  if (fecha === null) {
    return { ok: false, field: 'fecha', message: 'Ingresá la fecha como DD/MM/AAAA.' };
  }
  if (fecha < today && fecha !== keepFecha) {
    return { ok: false, field: 'fecha', message: 'La fecha ya pasó.' };
  }
  return { ok: true, input: { titulo, fecha } };
}
