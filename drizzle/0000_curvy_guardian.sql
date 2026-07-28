CREATE TABLE "experiments" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "experiments_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"title" varchar(225) NOT NULL,
	"hypothesis" text,
	"materials" text,
	"protocol" text,
	"observations" text,
	"results" text,
	"status" varchar(20) DEFAULT 'planned' NOT NULL,
	"userId" integer NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"u_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "users_u_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"email" varchar(225) NOT NULL,
	"password" varchar(225) NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "experiments" ADD CONSTRAINT "experiments_userId_users_u_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("u_id") ON DELETE no action ON UPDATE no action;