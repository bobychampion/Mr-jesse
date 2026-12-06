-- Files now live in Google Drive; rows pointing at the old upload folder are removed.
DELETE FROM "document_version";--> statement-breakpoint
DELETE FROM "staff_file";--> statement-breakpoint
DROP TABLE "channel" CASCADE;--> statement-breakpoint
DROP TABLE "channel_member" CASCADE;--> statement-breakpoint
DROP TABLE "message" CASCADE;--> statement-breakpoint
DROP TABLE "message_ack" CASCADE;--> statement-breakpoint
ALTER TABLE "document_version" DROP COLUMN "file_path";--> statement-breakpoint
ALTER TABLE "document_version" DROP COLUMN "file_name";--> statement-breakpoint
ALTER TABLE "document_version" DROP COLUMN "mime_type";--> statement-breakpoint
ALTER TABLE "document_version" DROP COLUMN "size_bytes";--> statement-breakpoint
ALTER TABLE "document_version" DROP COLUMN "sha256";--> statement-breakpoint
ALTER TABLE "obligation" DROP COLUMN "proof_path";--> statement-breakpoint
ALTER TABLE "obligation" DROP COLUMN "proof_name";--> statement-breakpoint
ALTER TABLE "obligation" DROP COLUMN "proof_mime";--> statement-breakpoint
ALTER TABLE "obligation" DROP COLUMN "proof_size";--> statement-breakpoint
ALTER TABLE "site" DROP COLUMN "down_alerted_at";--> statement-breakpoint
ALTER TABLE "staff" DROP COLUMN "photo_path";--> statement-breakpoint
ALTER TABLE "staff" DROP COLUMN "photo_mime";--> statement-breakpoint
ALTER TABLE "staff_file" DROP COLUMN "file_path";--> statement-breakpoint
ALTER TABLE "staff_file" DROP COLUMN "file_name";--> statement-breakpoint
ALTER TABLE "staff_file" DROP COLUMN "mime_type";--> statement-breakpoint
ALTER TABLE "staff_file" DROP COLUMN "size_bytes";--> statement-breakpoint
ALTER TABLE "staff_file" DROP COLUMN "sha256";--> statement-breakpoint
DROP TYPE "public"."channel_kind";