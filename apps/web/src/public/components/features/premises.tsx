import { HOUSEHOLD_PREMISES } from "@contracts/household-public";
import { Info } from "lucide-react";

import { css } from "~/styled-system/css";

/**
 * 数字の見かた。入金・支出・共通資産は範囲も基準も違うことを、必要なときに開いて読めるようにする。
 * 文面は AI 家計レビュー・AI に渡す記録と共通（HOUSEHOLD_PREMISES）。
 */
export function PremisesNote({ className }: { className?: string }) {
  return (
    <details
      data-testid="premises-note"
      className={`${css({
        fontSize: "sm",
        color: "text.secondary",
        bg: "bg.subtle",
        borderRadius: "md",
        px: "3",
        py: "2",
      })} ${className ?? ""}`}
    >
      <summary
        className={css({
          cursor: "pointer",
          fontWeight: "bold",
          minH: "32px",
          display: "flex",
          alignItems: "center",
          gap: "1.5",
        })}
      >
        <Info size={16} aria-hidden="true" />
        数字の見かた（入金・支出・共通資産は、範囲も基準も違います）
      </summary>
      <dl className={css({ mt: "2", display: "flex", flexDirection: "column", gap: "2" })}>
        {HOUSEHOLD_PREMISES.map((premise) => (
          <div key={premise.key}>
            <dt className={css({ fontWeight: "bold", fontSize: "xs", color: "text.primary" })}>
              {premise.title}
            </dt>
            <dd className={css({ fontSize: "xs", lineHeight: "1.7" })}>{premise.body}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
