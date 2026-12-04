-- ローカル開発 / e2e 用データ。何度実行しても同じ状態に戻る
DELETE FROM daily_expenses;
DELETE FROM monthly_category_expenses;
DELETE FROM monthly_incomes;
DELETE FROM account_balances;
DELETE FROM monthly_memos;
DELETE FROM monthly_reviews;
DELETE FROM review_generations;
DELETE FROM expense_categories WHERE created_by <> 'system';
UPDATE expense_categories SET is_active = 1, version = 1, updated_by = 'system';
UPDATE expense_categories SET name = '住居費', sort_order = 1 WHERE id = 'housing';
UPDATE expense_categories SET name = '食費', sort_order = 2 WHERE id = 'food';
UPDATE expense_categories SET name = '外食費', sort_order = 3 WHERE id = 'dining-out';
UPDATE expense_categories SET name = '日用品', sort_order = 4 WHERE id = 'daily-goods';
UPDATE expense_categories SET name = '水道光熱費', sort_order = 5 WHERE id = 'utilities';
UPDATE expense_categories SET name = '通信費', sort_order = 6 WHERE id = 'communication';
UPDATE expense_categories SET name = '交通費', sort_order = 7 WHERE id = 'transportation';
UPDATE expense_categories SET name = '医療費', sort_order = 8 WHERE id = 'medical';
UPDATE expense_categories SET name = '保険料', sort_order = 9 WHERE id = 'insurance';
UPDATE expense_categories SET name = '衣服・美容', sort_order = 10 WHERE id = 'clothing-beauty';
UPDATE expense_categories SET name = '趣味・娯楽', sort_order = 11 WHERE id = 'hobbies';
UPDATE expense_categories SET name = '結婚式関連', sort_order = 12 WHERE id = 'wedding';
UPDATE expense_categories SET name = '家具・家電', sort_order = 13 WHERE id = 'furniture-appliances';
UPDATE expense_categories SET name = '旅行', sort_order = 14 WHERE id = 'travel';
UPDATE expense_categories SET name = 'その他', sort_order = 15 WHERE id = 'other';
UPDATE bank_accounts SET name = 'サンプル銀行・代表口座', version = 1 WHERE id = 'main';
UPDATE bank_accounts SET name = 'サンプル銀行・貯蓄用', version = 1 WHERE id = 'savings';
DELETE FROM users_app;

-- 認証バイパス時は local@example.com としてログインする（Cookie miruka-dev-email で partner@example.com に切り替え可能）
-- wrangler.toml の ALLOWED_GOOGLE_EMAILS に含まれる2人。stranger@example.com はホワイトリスト外の確認用
INSERT INTO users_app (id, sub, email, name, version, created_at, updated_at) VALUES
  ('01954a8f-0000-7000-8000-000000000001', NULL, 'local@example.com', 'たろう（ローカル）', 1, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
  ('01954a8f-0000-7000-8000-000000000002', NULL, 'partner@example.com', 'はなこ（ローカル）', 1, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
  ('01954a8f-0000-7000-8000-000000000003', NULL, 'stranger@example.com', '許可されていない人', 1, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');
