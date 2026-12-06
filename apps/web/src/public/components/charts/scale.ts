/** 軸の目盛り（きりのよい値）を求める */
export function niceTicks(min: number, max: number, targetCount = 4): number[] {
  if (min === max) {
    if (max === 0) return [0, 1];
    min = Math.min(0, min);
    max = Math.max(0, max);
  }
  const span = max - min;
  const rough = span / targetCount;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalized = rough / magnitude;
  // 金額は円単位の整数なので、目盛りの間隔は1円以上にする（丸めで同じ目盛りが重複しないように）
  const step = Math.max(
    1,
    (normalized <= 1
      ? 1
      : normalized <= 2
        ? 2
        : normalized <= 2.5
          ? 2.5
          : normalized <= 5
            ? 5
            : 10) * magnitude,
  );
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let value = start; value <= end + step / 2; value += step) {
    ticks.push(Math.round(value));
  }
  return ticks;
}

export function linearScale(domain: [number, number], range: [number, number]) {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const ratio = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0);
  return (value: number) => r0 + (value - d0) * ratio;
}

/**
 * 棒の形。データ側の端だけ角を丸め、基線側は角を立てる（dataviz の仕様: 4px）。
 * y0 が基線、y1 がデータの端。
 */
export function barPath(x: number, width: number, y0: number, y1: number, radius = 4): string {
  const height = Math.abs(y1 - y0);
  const r = Math.min(radius, width / 2, height);
  if (height < 0.5) return "";
  if (y1 < y0) {
    // 上向き（正の値）
    return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + width - r}Q${x + width},${y1} ${x + width},${y1 + r}V${y0}Z`;
  }
  // 下向き（負の値）
  return `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + width - r}Q${x + width},${y1} ${x + width},${y1 - r}V${y0}Z`;
}

/** 横に並ぶラベルが重ならないよう、何個おきに表示するか */
export function labelStep(count: number, plotWidth: number, minSpacing = 34): number {
  if (count === 0) return 1;
  return Math.max(1, Math.ceil((count * minSpacing) / Math.max(plotWidth, 1)));
}

/**
 * 横軸に表示するラベルの位置。step おきに並べ、最新（最後）のラベルは必ず表示する。
 * 最後のラベルが直前のラベルと step より近いときは、直前のほうを省いて重なりを防ぐ
 */
export function axisLabelIndices(count: number, step: number): Set<number> {
  const indices: number[] = [];
  for (let i = 0; i < count; i += step) indices.push(i);
  const last = count - 1;
  if (last >= 0 && indices.at(-1) !== last) {
    if (indices.length > 1 && last - indices.at(-1)! < step) indices.pop();
    indices.push(last);
  }
  return new Set(indices);
}

/**
 * 横軸ラベルの下に添えるグループ名（年など）の位置。
 * 表示するラベルのうち、最初のものと、直前に表示したラベルからグループが変わったものにだけ付ける
 */
export function groupLabelIndices(
  groups: readonly (string | undefined)[],
  shown: ReadonlySet<number>,
): Set<number> {
  const result = new Set<number>();
  let previous: string | undefined;
  for (const i of [...shown].toSorted((a, b) => a - b)) {
    const group = groups[i];
    if (group !== undefined && group !== previous) result.add(i);
    previous = group;
  }
  return result;
}
