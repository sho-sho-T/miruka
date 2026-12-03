CREATE TABLE `account_balances` (
	`account_id` text NOT NULL,
	`recorded_on` text NOT NULL,
	`amount` integer NOT NULL,
	`version` integer NOT NULL,
	`created_at` text NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL,
	PRIMARY KEY(`account_id`, `recorded_on`),
	FOREIGN KEY (`account_id`) REFERENCES `bank_accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "account_balances_amount_non_negative" CHECK("account_balances"."amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE `bank_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`sort_order` integer NOT NULL,
	`version` integer NOT NULL,
	`created_at` text NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL,
	CONSTRAINT "bank_accounts_kind_valid" CHECK("bank_accounts"."kind" IN ('main', 'savings'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `bank_accounts_kind_unique` ON `bank_accounts` (`kind`);--> statement-breakpoint
CREATE TABLE `daily_expenses` (
	`date` text PRIMARY KEY NOT NULL,
	`amount` integer NOT NULL,
	`version` integer NOT NULL,
	`created_at` text NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL,
	CONSTRAINT "daily_expenses_amount_non_negative" CHECK("daily_expenses"."amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE `expense_categories` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`sort_order` integer NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`version` integer NOT NULL,
	`created_at` text NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `expense_categories_name_unique` ON `expense_categories` (`name`);--> statement-breakpoint
CREATE TABLE `monthly_category_expenses` (
	`year_month` text NOT NULL,
	`category_id` text NOT NULL,
	`amount` integer NOT NULL,
	`version` integer NOT NULL,
	`created_at` text NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL,
	PRIMARY KEY(`year_month`, `category_id`),
	FOREIGN KEY (`category_id`) REFERENCES `expense_categories`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "monthly_category_expenses_amount_non_negative" CHECK("monthly_category_expenses"."amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE `monthly_incomes` (
	`year_month` text PRIMARY KEY NOT NULL,
	`amount` integer NOT NULL,
	`version` integer NOT NULL,
	`created_at` text NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL,
	CONSTRAINT "monthly_incomes_amount_non_negative" CHECK("monthly_incomes"."amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE `monthly_memos` (
	`year_month` text PRIMARY KEY NOT NULL,
	`body` text NOT NULL,
	`version` integer NOT NULL,
	`created_at` text NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL
);
