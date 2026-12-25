// Which pbpstats fields are stored, and how they become the 14 GLUE components.
// Files written before this format hold only finished component values (`v`), worked out without
// charges. They are refused here, and scripts/lib/sync.ts pulls such a night again.
import { COMPONENTS } from "../../lib/formula.ts";

export type Row = Record<string, string | number | null | undefined>;

/** The fields each component is computed from. Scores depend on every one of them. */
const MAPPED = [
  "Steals", "RecoveredBlocks", "Offensive Fouls Drawn", "OffRebounds", "FG3M", "FtPoints", "FTA",
  "Loose Ball Fouls Drawn", "LiveBallTurnovers", "Usage", "ShootingFouls", "NonShootingPenaltyNonTakeFouls",
  "Offensive Fouls", "Fg2aBlocked", "Loose Ball Fouls",
] as const;

/**
 * From 2010-11 pbpstats counts charges in columns of their own. Before that they are inside its offensive
 * fouls: the two together run on without a break, at 3.7 a game in 2009-10 and 3.9 in 2010-11.
 */
const CHARGES = ["Charge Fouls Drawn", "Charge Fouls"] as const;
const FIRST_WITH_CHARGES = "2010-11";
/** At 0.6 charges a game, a night of this many without one is a renamed field and not luck. */
const GAMES_WITH_A_CHARGE = 13;

/** Stored under pbpstats' own names. The unmapped ones are kept so a formula change needs no re-pull. */
export const FIELDS: readonly string[] = [
  ...MAPPED,
  ...CHARGES, "FoulsDrawn", "Fouls", "Blocks", "Fg3aBlocked",
  "Turnovers", "DeadBallTurnovers", "BadPassTurnovers", "LostBallTurnovers", "BadPassSteals", "LostBallSteals",
  "FG2M", "FG2A", "FG3A", "SelfOReb", "DefRebounds", "SecondChancePoints", "PlusMinus", "OffPoss", "DefPoss",
];

export const num = (row: Row, key: string) => Number(row[key] ?? 0) || 0;

/** Values in FIELDS order. */
export const sourceValues = (row: Row): number[] => FIELDS.map((f) => num(row, f));

/** Component values in COMPONENTS order, from anything that can look a source field up by name. */
function componentValues(get: (field: string) => number): number[] {
  const values: Record<string, number> = {
    stl: get("Steals"),
    rblk: get("RecoveredBlocks"),
    ofd: get("Offensive Fouls Drawn") + get("Charge Fouls Drawn"),
    oreb: get("OffRebounds"),
    fg3m: get("FG3M"),
    ftm: get("FtPoints"),
    lbfd: get("Loose Ball Fouls Drawn"),
    lto: get("LiveBallTurnovers"),
    usg: Math.round(get("Usage") * 100) / 100,
    badf: get("ShootingFouls") + get("NonShootingPenaltyNonTakeFouls"),
    ofc: get("Offensive Fouls") + get("Charge Fouls"),
    mft: get("FTA") - get("FtPoints"),
    blkd: get("Fg2aBlocked"),
    lbfc: get("Loose Ball Fouls"),
  };
  return COMPONENTS.map((c) => values[c.key]);
}

type Stored = { s?: number[] };

/** Works out `v` for every player of a stored file. */
export function withComponents<P extends Stored>(file: { fields?: string[]; players: P[] }): (P & { v: number[] })[] {
  const at = new Map(file.fields?.map((f, i) => [f, i]));
  return file.players.map((p) => {
    const get = (field: string) => {
      const i = at.get(field);
      if (i === undefined || p.s === undefined) throw new Error(`stored file has no "${field}" column: pull it again with scripts/fetch.ts`);
      return p.s[i];
    };
    return { ...p, v: componentValues(get) };
  });
}

/**
 * Mapped fields that no player has. pbpstats leaves zeros out of a row, so a renamed field and a
 * night without a single loose ball foul look the same. See `checkFields` for telling them apart.
 */
export const absentFields = (players: Stored[]): string[] =>
  MAPPED.filter((f) => players.every((p) => !p.s?.[FIELDS.indexOf(f)]));

/**
 * Throws when a mapped field is gone. Over two seasons every night of four or more games had at least
 * five players with each field, while a two-game night (2025-12-10) really had no loose ball fouls.
 */
export function checkFields(players: Stored[], games: number, what: string, season = what.slice(0, 7)) {
  const noCharges = CHARGES.filter((f) => players.every((p) => !p.s?.[FIELDS.indexOf(f)]));
  if (noCharges.length > 0 && games >= GAMES_WITH_A_CHARGE && season >= FIRST_WITH_CHARGES) {
    throw new Error(`${what}: no player has ${noCharges.map((f) => `"${f}"`).join(", ")}, was it renamed?`);
  }
  const absent = absentFields(players);
  if (absent.length === 0) return;
  const message = `${what}: no player has ${absent.map((f) => `"${f}"`).join(", ")}`;
  const canBeZero = /Loose Ball|Offensive Fouls|RecoveredBlocks|NonShooting/;
  if (games >= 4 || absent.some((f) => !canBeZero.test(f))) throw new Error(`${message}, was it renamed?`);
  console.warn(`${message}, accepted for a ${games}-game night`);
}
