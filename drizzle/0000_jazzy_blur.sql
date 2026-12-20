CREATE TABLE `guests` (
	`id` text NOT NULL,
	`token` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`seen` integer NOT NULL,
	`offer` text,
	`answer` text,
	`input` text,
	FOREIGN KEY (`code`) REFERENCES `rooms`(`code`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`host` text NOT NULL,
	`seen` integer NOT NULL,
	`snapshot` text
);
