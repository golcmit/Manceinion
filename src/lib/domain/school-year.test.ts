import { describe, expect, it } from "vitest";
import {
  calculateEnrolmentYear,
  enrolmentYearFromRelativeOffset,
  formatRelativeGenerationLabel,
  getHogwartsStatusAtYear,
  getRelativeGradeOffset,
  HARRY_ENROLMENT_YEAR,
  isContemporary,
  normalizeCharacterDomainAttributes,
} from "./school-year";

describe("calculateEnrolmentYear (UK school year Sept 1 boundary)", () => {
  it("calculates Hermione Granger (1979-09-19) as 1991 enrolment (same year as Harry)", () => {
    expect(calculateEnrolmentYear("1979-09-19")).toBe(1991);
  });

  it("calculates Harry Potter (1980-07-31) as 1991 enrolment", () => {
    expect(calculateEnrolmentYear("1980-07-31")).toBe(1991);
  });

  it("handles the exact September 1 / September 2 boundary", () => {
    expect(calculateEnrolmentYear("1980-09-01")).toBe(1991);
    expect(calculateEnrolmentYear("1980-09-02")).toBe(1992);
    expect(calculateEnrolmentYear("1979-09-01")).toBe(1990);
    expect(calculateEnrolmentYear("1979-09-02")).toBe(1991);
  });

  it("handles January 1 and December 31 boundaries", () => {
    expect(calculateEnrolmentYear("1980-01-01")).toBe(1991);
    expect(calculateEnrolmentYear("1979-12-31")).toBe(1991);
  });

  it("rejects invalid date strings and non-existent calendar dates", () => {
    expect(() => calculateEnrolmentYear("1980/07/31")).toThrow();
    expect(() => calculateEnrolmentYear("1980-02-30")).toThrow();
    expect(() => calculateEnrolmentYear("1981-02-29")).toThrow();
    expect(calculateEnrolmentYear("1980-02-29")).toBe(1991); // leap year
  });
});

describe("Relative generation & bidirectional calculation", () => {
  it("computes offsets relative to Harry and Marauders generations", () => {
    expect(getRelativeGradeOffset(1991, "harry")).toBe(0);
    expect(getRelativeGradeOffset(1989, "harry")).toBe(2); // Fred & George
    expect(getRelativeGradeOffset(1992, "harry")).toBe(-1); // Ginny

    expect(getRelativeGradeOffset(1971, "marauders")).toBe(0);
    expect(getRelativeGradeOffset(1991, "marauders")).toBe(-20);
  });

  it("reverses relative offset back into enrolment year", () => {
    expect(enrolmentYearFromRelativeOffset("harry", 0)).toBe(1991);
    expect(enrolmentYearFromRelativeOffset("harry", 2)).toBe(1989);
    expect(enrolmentYearFromRelativeOffset("harry", -1)).toBe(1992);
    expect(enrolmentYearFromRelativeOffset("marauders", 0)).toBe(1971);
  });

  it("formats Japanese generation labels", () => {
    expect(formatRelativeGenerationLabel(1991, "harry")).toBe(
      "ハリー世代 ±0（同学年）"
    );
    expect(formatRelativeGenerationLabel(1989, "harry")).toBe("ハリー世代 +2");
    expect(formatRelativeGenerationLabel(1992, "harry")).toBe("ハリー世代 -1");
  });
});

describe("Hogwarts enrolment status & contemporaries", () => {
  it("determines pre-enrolment, enrolled grades 1..7, and graduated status", () => {
    expect(getHogwartsStatusAtYear(1991, 1990)).toEqual({
      status: "pre-enrolment",
      yearsUntilEnrolment: 1,
    });
    expect(getHogwartsStatusAtYear(1991, 1991)).toEqual({
      status: "enrolled",
      grade: 1,
    });
    expect(getHogwartsStatusAtYear(1991, 1993)).toEqual({
      status: "enrolled",
      grade: 3,
    });
    expect(getHogwartsStatusAtYear(1991, 1997)).toEqual({
      status: "enrolled",
      grade: 7,
    });
    expect(getHogwartsStatusAtYear(1991, 1998)).toEqual({
      status: "graduated",
      yearsSinceGraduation: 1,
    });
  });

  it("checks whether two students overlapped at Hogwarts", () => {
    expect(isContemporary(HARRY_ENROLMENT_YEAR, 1985)).toBe(true); // 7th year when Harry is 1st
    expect(isContemporary(HARRY_ENROLMENT_YEAR, 1984)).toBe(false); // graduated before Harry entered
    expect(isContemporary(HARRY_ENROLMENT_YEAR, 1997)).toBe(true); // 1st year when Harry is 7th
    expect(isContemporary(HARRY_ENROLMENT_YEAR, 1998)).toBe(false);
  });
});

describe("normalizeCharacterDomainAttributes", () => {
  it("forces House = None and wandId = null for Muggle and Squib", () => {
    expect(
      normalizeCharacterDomainAttributes({
        pedigree: "Muggle",
        house: "Gryffindor",
        wandId: "wand-1",
      })
    ).toEqual({
      pedigree: "Muggle",
      house: "None",
      wandId: null,
    });

    expect(
      normalizeCharacterDomainAttributes({
        pedigree: "Squib",
        house: "Slytherin",
        wandId: "wand-2",
      })
    ).toEqual({
      pedigree: "Squib",
      house: "None",
      wandId: null,
    });
  });

  it("preserves attributes for magical pedigrees", () => {
    expect(
      normalizeCharacterDomainAttributes({
        pedigree: "Half-blood",
        house: "Gryffindor",
        wandId: "wand-1",
      })
    ).toEqual({
      pedigree: "Half-blood",
      house: "Gryffindor",
      wandId: "wand-1",
    });
  });
});
