/** 合図の口は `v4/act/bus.ts` の1つ。音の側は、ここを通して聞く（自分からは出さない。決定の記録 0118） */
export type { ActEvent, ActId, Ground } from "../act/bus";
export { emit, on } from "../act/bus";
