import { expect, test } from "vitest";

import { toDonutItems } from "./donut-chart";

test("金額の多い順に並べ、0円は除き、多すぎる分は「ほか」にまとめる", () => {
  const entries = Array.from({ length: 10 }, (_, i) => ({
    key: `c${i}`,
    label: `c${i}`,
    value: i * 100,
  }));
  const items = toDonutItems(entries);
  expect(items).toHaveLength(7);
  expect(items[0]!.key).toBe("c9");
  expect(items.at(-1)).toMatchObject({
    key: "__rest",
    label: "ほか3カテゴリ",
    value: 300 + 200 + 100,
  });
  // グラフの合計は元の合計と一致する
  expect(items.reduce((t, i) => t + i.value, 0)).toBe(entries.reduce((t, e) => t + e.value, 0));
});

test("7件以下ならまとめない", () => {
  const items = toDonutItems([
    { key: "a", label: "a", value: 1 },
    { key: "b", label: "b", value: 0 },
  ]);
  expect(items.map((i) => i.key)).toEqual(["a"]);
});
