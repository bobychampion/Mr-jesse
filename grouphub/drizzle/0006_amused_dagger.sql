CREATE TABLE "site" (
	"id" text PRIMARY KEY NOT NULL,
	"company_id" text NOT NULL,
	"domain" text NOT NULL,
	"registrar" text,
	"hosting_provider" text,
	"hosting_server" text,
	"hosting_renews_on" date,
	"domain_expires_on" date,
	"notes" text,
	"check" jsonb,
	"checked_at" timestamp,
	"down_since" timestamp,
	"down_alerted_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "site_domain_unique" UNIQUE("domain")
);
--> statement-breakpoint
ALTER TABLE "site" ADD CONSTRAINT "site_company_id_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."company"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "site_company_idx" ON "site" USING btree ("company_id");