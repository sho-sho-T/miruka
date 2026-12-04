CREATE TABLE `monthly_reviews` (
	`year_month` text PRIMARY KEY NOT NULL,
	`content` text NOT NULL,
	`facts` text NOT NULL,
	`input_hash` text NOT NULL,
	`model` text NOT NULL,
	`version` integer NOT NULL,
	`created_at` text NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `review_generations` (
	`id` text PRIMARY KEY NOT NULL,
	`year_month` text NOT NULL,
	`status` text NOT NULL,
	`started_at` text NOT NULL,
	`started_by` text NOT NULL,
	`finished_at` text,
	`model` text,
	`input_tokens` integer,
	`output_tokens` integer,
	`error_code` text,
	CONSTRAINT "review_generations_status_valid" CHECK("review_generations"."status" IN ('running', 'succeeded', 'failed'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `review_generations_running_unique` ON `review_generations` (`year_month`) WHERE "review_generations"."status" = 'running';--> statement-breakpoint
CREATE INDEX `review_generations_started_at_idx` ON `review_generations` (`started_at`);