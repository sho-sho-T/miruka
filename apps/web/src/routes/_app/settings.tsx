import {
  ACCOUNT_NAME_MAX_LENGTH,
  CATEGORY_NAME_MAX_LENGTH,
  HouseholdCommandType,
  currentYearMonth,
  type AccountDto,
  type CategoryDto,
} from "@contracts/household-public";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Check, Pencil, Plus, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { LogoutButton } from "~/public/components/layout/app-shell";
import { Card, PageHeader, Pill } from "~/public/components/ui/household";
import {
  chipButton,
  primaryButton,
  secondaryButton,
  textInputStyle,
} from "~/public/components/ui/primitives";
import { assetOverviewQuery, categoriesQuery, useHouseholdCommand } from "~/public/lib/queries";
import { css, cx } from "~/styled-system/css";

export const Route = createFileRoute("/_app/settings")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(categoriesQuery()),
      context.queryClient.ensureQueryData(assetOverviewQuery(currentYearMonth(), 3)),
    ]),
  head: () => ({ meta: [{ title: "設定 | miruka" }] }),
  component: SettingsPage,
});

const iconButton = css({
  w: "44px",
  h: "44px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: "md",
  border: "none",
  bg: "transparent",
  color: "text.secondary",
  cursor: "pointer",
  flexShrink: 0,
  _hover: { bg: "bg.muted", color: "text.primary" },
  _disabled: { opacity: 0.3, cursor: "not-allowed" },
});

const rowClass = css({
  display: "flex",
  alignItems: "center",
  gap: "1",
  py: "1.5",
  borderBottom: "1px solid token(colors.border.subtle)",
  _last: { borderBottom: "none" },
});

function SettingsPage() {
  const { viewer } = Route.useRouteContext();
  const { data: categories } = useSuspenseQuery(categoriesQuery());
  const { data: assets } = useSuspenseQuery(assetOverviewQuery(currentYearMonth(), 3));

  return (
    <>
      <PageHeader
        title="設定"
        description="カテゴリと口座の名前を、ふたりの呼び方に合わせられます"
      />
      <div
        className={css({
          display: "grid",
          gridTemplateColumns: { base: "minmax(0, 1fr)", lg: "minmax(0, 3fr) minmax(0, 2fr)" },
          gap: "4",
          alignItems: "start",
        })}
      >
        <CategorySettings categories={categories} />
        <div className={css({ display: "flex", flexDirection: "column", gap: "4", minW: "0" })}>
          <Card title="口座名">
            <p
              className={css({
                fontSize: "xs",
                color: "text.tertiary",
                mb: "2",
                lineHeight: "1.7",
              })}
            >
              残高を記録する2つの共通口座の呼び名です。
            </p>
            {assets.accounts.map((account) => (
              <AccountRow key={account.id} account={account} />
            ))}
          </Card>
          <Card title="アカウント">
            <div className={css({ display: "flex", alignItems: "center", gap: "3" })}>
              <span
                aria-hidden="true"
                className={css({
                  flexShrink: 0,
                  w: "44px",
                  h: "44px",
                  borderRadius: "full",
                  bg: "bg.primary.muted",
                  color: "text.brand",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: "bold",
                })}
              >
                {viewer.name.slice(0, 1)}
              </span>
              <div className={css({ fontSize: "sm", minW: "0" })}>
                <div className={css({ fontWeight: "bold" })}>{viewer.name}</div>
                <div className={css({ color: "text.tertiary", overflowWrap: "anywhere" })}>
                  {viewer.email}
                </div>
              </div>
            </div>
            <p
              className={css({
                fontSize: "xs",
                color: "text.tertiary",
                mt: "3",
                lineHeight: "1.7",
              })}
            >
              miruka を使えるのは、登録されたふたりの Google アカウントだけです。
            </p>
            <div className={css({ mt: "3" })}>
              <LogoutButton className={cx(secondaryButton, css({ minH: "44px" }))} />
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

function NameEditor({
  initial,
  maxLength,
  label,
  onSave,
  onCancel,
  pending,
}: {
  initial: string;
  maxLength: number;
  label: string;
  onSave: (name: string) => void;
  onCancel: () => void;
  pending: boolean;
}) {
  const [name, setName] = useState(initial);
  const inputRef = useRef<HTMLInputElement>(null);
  // 「名前を変更」を押した直後に入力欄へ移動する（利用者の操作によるフォーカス移動）
  useEffect(() => inputRef.current?.focus(), []);
  const trimmed = name.trim();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (trimmed === "" || trimmed === initial) return onCancel();
    onSave(trimmed);
  };
  return (
    <form onSubmit={submit} className={css({ display: "flex", gap: "1", flex: "1", minW: "0" })}>
      <input
        aria-label={label}
        className={cx(textInputStyle, css({ flex: "1", minW: "0" }))}
        value={name}
        maxLength={maxLength}
        ref={inputRef}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => event.key === "Escape" && onCancel()}
      />
      <button
        type="submit"
        className={iconButton}
        aria-label="名前を保存"
        disabled={pending || trimmed === ""}
      >
        <Check size={18} aria-hidden="true" />
      </button>
      <button type="button" className={iconButton} aria-label="編集をやめる" onClick={onCancel}>
        <X size={18} aria-hidden="true" />
      </button>
    </form>
  );
}

function CategorySettings({ categories }: { categories: readonly CategoryDto[] }) {
  const command = useHouseholdCommand();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");

  const move = (index: number, delta: number) => {
    const ids = categories.map((c) => c.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target]!, ids[index]!];
    command.mutate({ commandType: HouseholdCommandType.ReorderCategories, categoryIds: ids });
  };

  const add = (event: FormEvent) => {
    event.preventDefault();
    const name = newName.trim();
    if (name === "") return;
    command.mutate(
      { commandType: HouseholdCommandType.CreateCategory, name },
      { onSuccess: () => setNewName("") },
    );
  };

  return (
    <Card title="支出カテゴリ">
      <p className={css({ fontSize: "xs", color: "text.tertiary", mb: "3", lineHeight: "1.7" })}>
        使わなくなったカテゴリは「使わない」にすると入力欄から外れます。過去に入れた金額はそのまま残ります。
      </p>
      <ul aria-label="支出カテゴリの一覧">
        {categories.map((category, index) => (
          <li key={category.id} className={rowClass} data-testid="category-row">
            {editingId === category.id ? (
              <NameEditor
                initial={category.name}
                maxLength={CATEGORY_NAME_MAX_LENGTH}
                label={`${category.name}の新しい名前`}
                pending={command.isPending}
                onCancel={() => setEditingId(null)}
                onSave={(name) =>
                  command.mutate(
                    {
                      commandType: HouseholdCommandType.UpdateCategory,
                      categoryId: category.id,
                      name,
                      expectedVersion: category.version,
                    },
                    { onSuccess: () => setEditingId(null) },
                  )
                }
              />
            ) : (
              <>
                <span
                  className={css({
                    flex: "1",
                    minW: "0",
                    overflowWrap: "anywhere",
                    color: category.isActive ? "text.primary" : "text.tertiary",
                  })}
                >
                  {category.name}
                  {!category.isActive && (
                    <span className={css({ ml: "2" })}>
                      <Pill tone="neutral">使わない</Pill>
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  className={iconButton}
                  aria-label={`${category.name}の名前を変更`}
                  onClick={() => setEditingId(category.id)}
                >
                  <Pencil size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={cx(chipButton, css({ flexShrink: 0, minH: "36px", px: "3" }))}
                  disabled={command.isPending}
                  aria-label={
                    category.isActive
                      ? `${category.name}を使わないにする`
                      : `${category.name}を使うにする`
                  }
                  onClick={() =>
                    command.mutate({
                      commandType: HouseholdCommandType.UpdateCategory,
                      categoryId: category.id,
                      isActive: !category.isActive,
                      expectedVersion: category.version,
                    })
                  }
                >
                  {category.isActive ? "使わない" : "使う"}
                </button>
                <button
                  type="button"
                  className={iconButton}
                  aria-label={`${category.name}を上へ`}
                  disabled={index === 0 || command.isPending}
                  onClick={() => move(index, -1)}
                >
                  <ArrowUp size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={iconButton}
                  aria-label={`${category.name}を下へ`}
                  disabled={index === categories.length - 1 || command.isPending}
                  onClick={() => move(index, 1)}
                >
                  <ArrowDown size={16} aria-hidden="true" />
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={add} className={css({ display: "flex", gap: "2", mt: "4" })}>
        <label htmlFor="new-category" className={css({ srOnly: true })}>
          追加するカテゴリ名
        </label>
        <input
          id="new-category"
          className={cx(textInputStyle, css({ flex: "1", minW: "0" }))}
          placeholder="新しいカテゴリ名"
          value={newName}
          maxLength={CATEGORY_NAME_MAX_LENGTH}
          onChange={(event) => setNewName(event.target.value)}
        />
        <button
          type="submit"
          className={cx(primaryButton, css({ minH: "44px", flexShrink: 0 }))}
          disabled={newName.trim() === "" || command.isPending}
        >
          <Plus size={18} aria-hidden="true" />
          追加
        </button>
      </form>
    </Card>
  );
}

function AccountRow({ account }: { account: AccountDto }) {
  const command = useHouseholdCommand();
  const [editing, setEditing] = useState(false);
  return (
    <div className={rowClass} data-testid="account-row">
      {editing ? (
        <NameEditor
          initial={account.name}
          maxLength={ACCOUNT_NAME_MAX_LENGTH}
          label={`${account.name}の新しい名前`}
          pending={command.isPending}
          onCancel={() => setEditing(false)}
          onSave={(name) =>
            command.mutate(
              {
                commandType: HouseholdCommandType.RenameAccount,
                accountId: account.id,
                name,
                expectedVersion: account.version,
              },
              { onSuccess: () => setEditing(false) },
            )
          }
        />
      ) : (
        <>
          <div className={css({ flex: "1", minW: "0" })}>
            <div className={css({ fontSize: "xs", color: "text.tertiary", fontWeight: "bold" })}>
              {account.kind === "main" ? "代表口座" : "貯蓄用口座"}
            </div>
            <div className={css({ overflowWrap: "anywhere" })}>{account.name}</div>
          </div>
          <button
            type="button"
            className={iconButton}
            aria-label={`${account.name}の名前を変更`}
            onClick={() => setEditing(true)}
          >
            <Pencil size={16} aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
}
