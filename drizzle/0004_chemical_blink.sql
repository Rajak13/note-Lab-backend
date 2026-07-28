CREATE TABLE "experiment_chats" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "experiment_chats_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"experimentId" integer NOT NULL,
	"userId" integer NOT NULL,
	"messages" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"summarized" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"lastActiveAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "experiments" ADD COLUMN "aiInsight" text;--> statement-breakpoint
ALTER TABLE "experiments" ADD COLUMN "aiInsightUpdatedAt" timestamp;--> statement-breakpoint
ALTER TABLE "experiment_chats" ADD CONSTRAINT "experiment_chats_experimentId_experiments_id_fk" FOREIGN KEY ("experimentId") REFERENCES "public"."experiments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "experiment_chats" ADD CONSTRAINT "experiment_chats_userId_users_u_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("u_id") ON DELETE cascade ON UPDATE no action;