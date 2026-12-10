import type { RepoResult } from '@/core/data/repoResult';

import type { MyTeam, TeamActivity, TeamMember } from './team';

export type { RepoResult };

/** Contrato de acceso a datos de equipo: la UI y los hooks solo conocen esta interfaz. */
export interface TeamRepository {
  myTeam(): Promise<RepoResult<MyTeam>>;
  /**
   * Mi equipo (hasta los niveles que permite mi plan), con sus números del mes (vacío si no soy directora de nadie).
   * `mes` es cualquier día del mes pedido (AAAA-MM-DD); sin él, el mes actual.
   */
  tree(mes?: string): Promise<RepoResult<TeamMember[]>>;
  /** Pedidos que cargó mi equipo en los últimos `dias` días, del más nuevo al más viejo. */
  activity(dias?: number): Promise<RepoResult<TeamActivity[]>>;
  /** Unirme al equipo de la directora dueña del código; al unirme acepto compartir. */
  join(codigo: string): Promise<RepoResult<null>>;
  leave(): Promise<RepoResult<null>>;
  setSharing(comparte: boolean): Promise<RepoResult<null>>;
  removeMember(memberId: string): Promise<RepoResult<null>>;
}

/** Guarda en este teléfono hasta cuándo vio las novedades del equipo (momento ISO). */
export interface TeamSeenStore {
  /** null si nunca lo vio o si no se pudo leer. */
  get(): Promise<string | null>;
  set(seenAt: string): Promise<void>;
}
