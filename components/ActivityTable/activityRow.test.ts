import { getRowTitle, getStreamKind, isDirectStream } from "./activityRow";

describe("getStreamKind", () => {
  it("uses directPlay when there is no transcoding info", () => {
    expect(getStreamKind({ directPlay: true })).toBe("direct");
    expect(getStreamKind({})).toBe("direct");
    expect(getStreamKind({ directPlay: false, transcodingInfo: null })).toBe("other");
  });

  it("names the transcoded streams", () => {
    expect(getStreamKind({ transcodingInfo: { isVideoDirect: false, isAudioDirect: true } })).toBe("video");
    expect(getStreamKind({ transcodingInfo: { isVideoDirect: true, isAudioDirect: false } })).toBe("audio");
    expect(getStreamKind({ transcodingInfo: { isVideoDirect: false, isAudioDirect: false } })).toBe("both");
    expect(getStreamKind({ transcodingInfo: { isVideoDirect: true, isAudioDirect: true } })).toBe("other");
  });

  it("tells a direct stream apart from a transcode", () => {
    const bothDirect = { isVideoDirect: true, isAudioDirect: true };
    expect(getStreamKind({ directPlay: false, playMethod: "DirectStream" })).toBe("directStream");
    expect(getStreamKind({ directPlay: false, playMethod: "Transcode", transcodingInfo: bothDirect })).toBe("directStream");
    expect(isDirectStream({ directPlay: true, playMethod: "DirectPlay" })).toBe(false);
    expect(isDirectStream({ playMethod: "DirectStream", transcodingInfo: { isVideoDirect: false, isAudioDirect: true } })).toBe(false);
  });
});

describe("getRowTitle", () => {
  it("splits the series from the episode", () => {
    expect(getRowTitle({ seriesName: "Show", name: "Pilot", fullName: "Show : S01E01 - Pilot" })).toEqual({
      title: "Show",
      subtitle: "S01E01 - Pilot",
    });
  });

  it("falls back to the episode name when the full name has another format", () => {
    expect(getRowTitle({ seriesName: "Show", name: "Pilot", fullName: "Pilot" })).toEqual({ title: "Show", subtitle: "Pilot" });
  });

  it("has no subtitle without a series", () => {
    expect(getRowTitle({ name: "Movie", fullName: "Movie" })).toEqual({ title: "Movie", subtitle: null });
    expect(getRowTitle({ name: "Movie" })).toEqual({ title: "Movie", subtitle: null });
  });
});
