import type { RepoResult } from '@/core/data/repoResult';

import type { Attendance, Meeting, MeetingInput } from './meeting';

/** Contrato de acceso a datos de reuniones. */
export interface MeetingRepository {
  /** Las que creé y las de mi directora que me incluyen. */
  list(): Promise<RepoResult<Meeting[]>>;
  get(id: string): Promise<RepoResult<Meeting | null>>;
  create(input: MeetingInput): Promise<RepoResult<Meeting>>;
  update(id: string, input: MeetingInput): Promise<RepoResult<Meeting>>;
  remove(id: string): Promise<RepoResult<null>>;
  /** Asistencia de una reunión (la directora ve la de todas; la consultora, solo la suya). */
  attendance(meetingId: string): Promise<RepoResult<Attendance[]>>;
  /** Asistencia de las reuniones que creé entre `desde` y `hasta` (AAAA-MM-DD, inclusive). */
  myMeetingsAttendance(desde: string, hasta: string): Promise<RepoResult<Attendance[]>>;
  /** Marca si fue o no (la directora). */
  setAttendance(meetingId: string, memberId: string, asistio: boolean): Promise<RepoResult<null>>;
}
