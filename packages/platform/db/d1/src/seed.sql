DELETE FROM users_app;

-- ローカル開発 / e2e 用ユーザー（認証バイパス時は local@example.com としてログインする）
INSERT INTO users_app (id, sub, email, name, version, created_at, updated_at) VALUES
  ('01954a8f-0000-7000-8000-000000000001', NULL, 'local@example.com', 'ローカル太郎', 1, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');
