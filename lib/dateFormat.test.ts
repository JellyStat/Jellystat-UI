import { formatShortDuration, formatTimeAgo } from "./dateFormat";

jest.mock("./i18n", () => ({ __esModule: true, default: { language: "en-US" } }));

describe("formatShortDuration", () => {
  it("shows the two largest units", () => {
    expect(formatShortDuration(36 * 86400 + 21 * 3600 + 59)).toBe("36d 21h");
    expect(formatShortDuration(4 * 3600 + 12 * 60)).toBe("4h 12m");
    expect(formatShortDuration(45.7)).toBe("45s");
  });

  it("drops a zero second unit", () => {
    expect(formatShortDuration(86400 + 300)).toBe("1d");
  });

  it("is empty when there is no duration", () => {
    expect(formatShortDuration(0)).toBe("");
    expect(formatShortDuration(null)).toBe("");
  });
});

describe("formatTimeAgo", () => {
  const ago = (seconds: number) => formatTimeAgo(Date.now() - seconds * 1000);

  it("uses the largest whole unit", () => {
    expect(ago(47 * 86400 + 5)).toBe("47d ago");
    expect(ago(2 * 3600 + 5)).toBe("2h ago");
    expect(ago(125)).toBe("2m ago");
  });

  it("is empty for missing or invalid dates", () => {
    expect(formatTimeAgo(null)).toBe("");
    expect(formatTimeAgo("nope")).toBe("");
  });
});
