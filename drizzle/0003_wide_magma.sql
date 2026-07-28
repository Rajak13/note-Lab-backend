CREATE TABLE "folders" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "folders_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" varchar(255) NOT NULL,
	"color" varchar(50) DEFAULT '#C94A3C' NOT NULL,
	"parentId" integer,
	"starred" varchar(10) DEFAULT 'false' NOT NULL,
	"userId" integer NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "experiments" ADD COLUMN "blocks" text;--> statement-breakpoint
ALTER TABLE "experiments" ADD COLUMN "canvasJson" text;--> statement-breakpoint
ALTER TABLE "experiments" ADD COLUMN "subject" varchar(255);--> statement-breakpoint
ALTER TABLE "folders" ADD CONSTRAINT "folders_parentId_folders_id_fk" FOREIGN KEY ("parentId") REFERENCES "public"."folders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "folders" ADD CONSTRAINT "folders_userId_users_u_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("u_id") ON DELETE no action ON UPDATE no action;