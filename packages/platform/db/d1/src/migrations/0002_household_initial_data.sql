-- 共通口座（メイン / 貯蓄用の2件で固定）と初期カテゴリ。名称は設定画面から変更できる
INSERT INTO `bank_accounts` (`id`, `kind`, `name`, `sort_order`, `version`, `created_at`, `created_by`, `updated_at`, `updated_by`) VALUES
  ('main', 'main', 'サンプル銀行・代表口座', 1, 1, '2026-12-01T00:00:00.000Z', 'system', '2026-12-01T00:00:00.000Z', 'system'),
  ('savings', 'savings', 'サンプル銀行・貯蓄用', 2, 1, '2026-12-01T00:00:00.000Z', 'system', '2026-12-01T00:00:00.000Z', 'system');
--> statement-breakpoint
INSERT INTO `expense_categories` (`id`, `name`, `sort_order`, `is_active`, `version`, `created_at`, `created_by`, `updated_at`, `updated_by`) VALUES
  ('housing', '住居費', 1, 1, 1, '2026-12-01T00:00:00.000Z', 'system', '2026-12-01T00:00:00.000Z', 'system'),
  ('food', '食費', 2, 1, 1, '2026-12-01T00:00:00.000Z', 'system', '2026-12-01T00:00:00.000Z', 'system'),
  ('dining-out', '外食費', 3, 1, 1, '2026-12-01T00:00:00.000Z', 'system', '2026-12-01T00:00:00.000Z', 'system'),
  ('daily-goods', '日用品', 4, 1, 1, '2026-12-01T00:00:00.000Z', 'system', '2026-12-01T00:00:00.000Z', 'system'),
  ('utilities', '水道光熱費', 5, 1, 1, '2026-12-01T00:00:00.000Z', 'system', '2026-12-01T00:00:00.000Z', 'system'),
  ('communication', '通信費', 6, 1, 1, '2026-12-01T00:00:00.000Z', 'system', '2026-12-01T00:00:00.000Z', 'system'),
  ('transportation', '交通費', 7, 1, 1, '2026-12-01T00:00:00.000Z', 'system', '2026-12-01T00:00:00.000Z', 'system'),
  ('medical', '医療費', 8, 1, 1, '2026-12-01T00:00:00.000Z', 'system', '2026-12-01T00:00:00.000Z', 'system'),
  ('insurance', '保険料', 9, 1, 1, '2026-12-01T00:00:00.000Z', 'system', '2026-12-01T00:00:00.000Z', 'system'),
  ('clothing-beauty', '衣服・美容', 10, 1, 1, '2026-12-01T00:00:00.000Z', 'system', '2026-12-01T00:00:00.000Z', 'system'),
  ('hobbies', '趣味・娯楽', 11, 1, 1, '2026-12-01T00:00:00.000Z', 'system', '2026-12-01T00:00:00.000Z', 'system'),
  ('wedding', '結婚式関連', 12, 1, 1, '2026-12-01T00:00:00.000Z', 'system', '2026-12-01T00:00:00.000Z', 'system'),
  ('furniture-appliances', '家具・家電', 13, 1, 1, '2026-12-01T00:00:00.000Z', 'system', '2026-12-01T00:00:00.000Z', 'system'),
  ('travel', '旅行', 14, 1, 1, '2026-12-01T00:00:00.000Z', 'system', '2026-12-01T00:00:00.000Z', 'system'),
  ('other', 'その他', 15, 1, 1, '2026-12-01T00:00:00.000Z', 'system', '2026-12-01T00:00:00.000Z', 'system');
