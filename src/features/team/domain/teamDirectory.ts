import type { RepoResult } from '@/core/data/repoResult';

/** Alguien de mi equipo, solo con su nombre (para asignar metas o marcar asistencia). */
export type TeamPerson = {
  id: string;
  nombre: string;
  /** 1 = la sumé yo; 2 = la sumó una del nivel 1; y así hasta 10. */
  nivel: number;
  patrocinadoraId: string | null;
};

/** Lista de nombres de mi equipo, sin números. */
export interface TeamDirectoryRepository {
  list(): Promise<RepoResult<TeamPerson[]>>;
}

/** Las de primera línea (las que sumé yo). */
export function firstLine(people: TeamPerson[]): TeamPerson[] {
  return people.filter((person) => person.nivel === 1);
}
