import { formatYearMonthJa, type ReviewContentDto } from "@contracts/household-public";
import type {
  ReviewWriter,
  ReviewWriterInput,
  ReviewWriterResult,
} from "@modules/household-write-model";

export const SAMPLE_MODEL = "sample";

const formatter = new Intl.NumberFormat("ja-JP");
const yen = (value: number) => `${formatter.format(value)}円`;

/**
 * API キーが無いローカル開発・e2e 用。AI を呼ばず、事実から決まった形の文章を作る。
 * 画面・保存・印刷の流れを、費用をかけずに確かめるためのもの（本番では使わない）。
 */
export class SampleReviewWriter implements ReviewWriter {
  async write({ facts }: ReviewWriterInput): Promise<ReviewWriterResult> {
    const month = formatYearMonthJa(facts.month);
    const observations: ReviewContentDto["observations"][number][] = [];
    if (facts.spending) {
      observations.push({
        topic: "everyday",
        title: "ふだんの生活費",
        body: `ふだんの支出の合計は ${yen(facts.spending.everydayTotal)} でした。`,
      });
      if (facts.spending.occasionalTotal > 0) {
        observations.push({
          topic: "special",
          title: "この月ならではの出費",
          body: `${facts.spending.occasionalCategoryNames.join("・")}に ${yen(facts.spending.occasionalTotal)} を使いました。`,
        });
      }
    }
    const topDay = facts.daily?.topDays[0];
    if (topDay) {
      observations.push({
        topic: "rhythm",
        title: "支出の大きかった日",
        body: `いちばん支出が大きかった日は ${yen(topDay.amount)} でした。`,
      });
    }
    const assetChange = facts.assets.changeOverYear ?? facts.assets.changeOverHalfYear;
    if (assetChange !== null) {
      observations.push({
        topic: "assets",
        title: "共通資産の流れ",
        body: `共通資産は${facts.assets.changeOverYear !== null ? "1年前" : "半年前"}から ${yen(Math.abs(assetChange))} ${assetChange >= 0 ? "増えました" : "減りました"}。`,
      });
    }
    if (facts.totals.expense !== null && facts.history.typicalExpense !== null) {
      observations.push({
        topic: "trend",
        title: "いつもの月とくらべて",
        body: `いつもの月の支出は ${yen(facts.history.typicalExpense)}、この月は ${yen(facts.totals.expense)} でした。`,
      });
    }
    if (observations.length === 0) {
      observations.push({
        topic: "everyday",
        title: "記録が始まりました",
        body: "記録が増えると、ここに気づいたことが並びます。",
      });
    }
    const content: ReviewContentDto = {
      headline: `${month}のふりかえり（サンプル）`,
      summary:
        facts.totals.expense !== null
          ? `これはローカル確認用のサンプルです。${month}の支出は ${yen(facts.totals.expense)} でした。`
          : `これはローカル確認用のサンプルです。${month}の日別の支出はまだ記録されていません。`,
      observations: observations.slice(0, 4),
      appreciations: ["記録を続けられています。"],
      questions: ["この月でいちばん印象に残っているお金の使いみちは何でしたか？"],
      lookingAhead: facts.memo ? "メモに書いたことを、来月も見返してみましょう。" : null,
    };
    return {
      ok: true,
      content,
      usage: { model: SAMPLE_MODEL, inputTokens: 0, outputTokens: 0 },
    };
  }
}
