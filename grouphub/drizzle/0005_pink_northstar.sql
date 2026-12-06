CREATE TYPE "public"."obligation_frequency" AS ENUM('monthly', 'quarterly', 'annual');--> statement-breakpoint
CREATE TYPE "public"."obligation_status" AS ENUM('due', 'filed', 'not_applicable');--> statement-breakpoint
CREATE TABLE "obligation" (
	"id" text PRIMARY KEY NOT NULL,
	"template_id" text NOT NULL,
	"company_id" text NOT NULL,
	"period" text NOT NULL,
	"due_on" date NOT NULL,
	"status" "obligation_status" DEFAULT 'due' NOT NULL,
	"amount_kobo" bigint,
	"reference" text,
	"filed_on" date,
	"filed_by" text,
	"notes" text,
	"proof_path" text,
	"proof_name" text,
	"proof_mime" text,
	"proof_size" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "obligation_template" (
	"id" text PRIMARY KEY NOT NULL,
	"company_id" text NOT NULL,
	"code" text,
	"name" text NOT NULL,
	"authority" text,
	"frequency" "obligation_frequency" NOT NULL,
	"due_day" integer NOT NULL,
	"due_month" integer,
	"notes" text,
	"confirmed" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "obligation" ADD CONSTRAINT "obligation_template_id_obligation_template_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."obligation_template"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "obligation" ADD CONSTRAINT "obligation_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "obligation" ADD CONSTRAINT "obligation_filed_by_user_id_fk" FOREIGN KEY ("filed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "obligation_template" ADD CONSTRAINT "obligation_template_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "obligation_period_uq" ON "obligation" USING btree ("template_id","period");--> statement-breakpoint
CREATE INDEX "obligation_company_due_idx" ON "obligation" USING btree ("company_id","due_on");--> statement-breakpoint
CREATE INDEX "obligation_template_company_idx" ON "obligation_template" USING btree ("company_id");