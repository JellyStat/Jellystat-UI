export interface ChartStat {
  legend: string;
  count: number;
  playDuration: number;
  /** Bytes; only set by LibrarySizeTrends */
  size?: number;
}
