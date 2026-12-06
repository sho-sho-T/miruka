import { describe, expect, test } from "vitest";

import { axisLabelIndices, barPath, labelStep, linearScale, niceTicks } from "./scale";

describe("niceTicks", () => {
  test("0 から最大値を覆うきりのよい目盛り", () => {
    expect(niceTicks(0, 236000)).toEqual([0, 100000, 200000, 300000]);
  });

  test("範囲が狭くても目盛りが重複しない（1円刻み以上）", () => {
    const ticks = niceTicks(0, 1.1);
    expect(new Set(ticks).size).toBe(ticks.length);
    expect(ticks[0]).toBe(0);
  });

  test("負の値を含む", () => {
    const ticks = niceTicks(-50000, 64000);
    expect(ticks[0]).toBeLessThanOrEqual(-50000);
    expect(ticks.at(-1)).toBeGreaterThanOrEqual(64000);
    expect(ticks).toContain(0);
  });

  test("すべて 0 でも目盛りを返す", () => {
    expect(niceTicks(0, 0)).toEqual([0, 1]);
  });
});

test("linearScale", () => {
  const scale = linearScale([0, 100], [200, 0]);
  expect(scale(0)).toBe(200);
  expect(scale(50)).toBe(100);
});

test("barPath は高さ 0 なら何も描かない", () => {
  expect(barPath(0, 10, 100, 100)).toBe("");
  expect(barPath(0, 10, 100, 50)).toMatch(/^M0,100/);
});

test("labelStep", () => {
  expect(labelStep(31, 300)).toBe(4);
  expect(labelStep(6, 600)).toBe(1);
});

describe("axisLabelIndices", () => {
  test("step おきに並べ、最後がちょうど step の倍数ならそのまま", () => {
    expect([...axisLabelIndices(7, 2)]).toEqual([0, 2, 4, 6]);
  });
  test("最後が直前のラベルに近いときは直前を省く", () => {
    expect([...axisLabelIndices(12, 2)]).toEqual([0, 2, 4, 6, 8, 11]);
    expect([...axisLabelIndices(13, 3)]).toEqual([0, 3, 6, 9, 12]);
    expect([...axisLabelIndices(14, 3)]).toEqual([0, 3, 6, 9, 13]);
  });
  test("step が 1 なら全部表示", () => {
    expect([...axisLabelIndices(3, 1)]).toEqual([0, 1, 2]);
  });
  test("1 つだけ・空", () => {
    expect([...axisLabelIndices(1, 1)]).toEqual([0]);
    expect([...axisLabelIndices(0, 1)]).toEqual([]);
  });
});
