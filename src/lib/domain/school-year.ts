/**
 * 英国学年度ドメイン計算エンジン (Pure Functions)
 *
 * - ホグワーツは 9月1日入学・7年制（1年次〜7年次）
 * - 9月1日以前生まれ: 誕生年 + 11 年入学
 * - 9月2日以降生まれ: 誕生年 + 12 年入学
 */

export const HARRY_ENROLMENT_YEAR = 1991;
export const MARAUDERS_ENROLMENT_YEAR = 1971;
export const HOGWARTS_DURATION_YEARS = 7;

export type GenerationBase = "harry" | "marauders";

export type Pedigree =
  | "Pure-blood"
  | "Half-blood"
  | "Muggle-born"
  | "Squib"
  | "Muggle"
  | "Unknown";

export type House =
  | "Gryffindor"
  | "Slytherin"
  | "Ravenclaw"
  | "Hufflepuff"
  | "None";

export type HogwartsStatus =
  | { status: "pre-enrolment"; yearsUntilEnrolment: number }
  | { status: "enrolled"; grade: 1 | 2 | 3 | 4 | 5 | 6 | 7 }
  | { status: "graduated"; yearsSinceGraduation: number };

export interface ParsedDate {
  year: number;
  month: number;
  day: number;
}

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * YYYY-MM-DD 形式の日付文字列を厳密にパース・検証する
 */
export function parseIsoDate(dateStr: string): ParsedDate {
  const match = ISO_DATE_PATTERN.exec(dateStr.trim());
  if (!match) {
    throw new Error(`Invalid date format (expected YYYY-MM-DD): "${dateStr}"`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new Error(`Invalid calendar date: "${dateStr}"`);
  }

  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`Non-existent calendar date: "${dateStr}"`);
  }

  return { year, month, day };
}

/**
 * 生年月日 (YYYY-MM-DD) から英国学年度ルールで入学年度 (西暦・秋) を決定論的に算出する
 * - 9月1日以前生まれ: 誕生年 + 11
 * - 9月2日以降生まれ: 誕生年 + 12
 */
export function calculateEnrolmentYear(dateOfBirth: string): number {
  const { year, month, day } = parseIsoDate(dateOfBirth);
  if (month < 9 || (month === 9 && day === 1)) {
    return year + 11;
  }
  return year + 12;
}

/**
 * 基準世代（ハリー世代 / 親世代）に対する相対学年差を返す
 * - 正の値: 基準より先輩（年上）
 * - 0: 同学年
 * - 負の値: 基準より後輩（年下）
 */
export function getRelativeGradeOffset(
  enrolmentYear: number,
  base: GenerationBase
): number {
  const baseYear =
    base === "harry" ? HARRY_ENROLMENT_YEAR : MARAUDERS_ENROLMENT_YEAR;
  return baseYear - enrolmentYear;
}

/**
 * 相対学年差から入学年度を逆算する（双方向算出）
 * 例: ("harry", 0) -> 1991, ("harry", +2) -> 1989, ("harry", -1) -> 1992
 */
export function enrolmentYearFromRelativeOffset(
  base: GenerationBase,
  offset: number
): number {
  const baseYear =
    base === "harry" ? HARRY_ENROLMENT_YEAR : MARAUDERS_ENROLMENT_YEAR;
  return baseYear - offset;
}

/**
 * 相対学年差の表示ラベルを生成する（例: "ハリー世代 ±0（同学年）", "ハリー世代 +2", "親世代 -1"）
 */
export function formatRelativeGenerationLabel(
  enrolmentYear: number,
  base: GenerationBase
): string {
  const label = base === "harry" ? "ハリー世代" : "親世代";
  const offset = getRelativeGradeOffset(enrolmentYear, base);
  if (offset === 0) {
    return `${label} ±0（同学年）`;
  }
  return offset > 0 ? `${label} +${offset}` : `${label} ${offset}`;
}

/**
 * 指定された学年度（秋開始の西暦年、例: 1991 = ハリー1年次）における在籍状況を返す
 */
export function getHogwartsStatusAtYear(
  enrolmentYear: number,
  academicYear: number
): HogwartsStatus {
  const grade = academicYear - enrolmentYear + 1;
  if (grade < 1) {
    return {
      status: "pre-enrolment",
      yearsUntilEnrolment: 1 - grade,
    };
  }
  if (grade <= HOGWARTS_DURATION_YEARS) {
    return {
      status: "enrolled",
      grade: grade as 1 | 2 | 3 | 4 | 5 | 6 | 7,
    };
  }
  return {
    status: "graduated",
    yearsSinceGraduation: grade - HOGWARTS_DURATION_YEARS,
  };
}

/**
 * 2人のキャラクターがホグワーツに同時期在籍していたかを判定する
 */
export function isContemporary(
  enrolmentYearA: number,
  enrolmentYearB: number
): boolean {
  return Math.abs(enrolmentYearA - enrolmentYearB) < HOGWARTS_DURATION_YEARS;
}

/**
 * 血統による属性制約を適用して正規化する
 * - Muggle または Squib の場合は House = 'None', wandId = null を強制する
 */
export function normalizeCharacterDomainAttributes<
  T extends { pedigree: Pedigree; house: House; wandId: string | null }
>(input: T): T {
  if (input.pedigree === "Muggle" || input.pedigree === "Squib") {
    return {
      ...input,
      house: "None",
      wandId: null,
    };
  }
  return input;
}
