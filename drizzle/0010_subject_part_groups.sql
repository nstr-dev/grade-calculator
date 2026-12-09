ALTER TABLE "subject_parts" ADD COLUMN "rounding" double precision;--> statement-breakpoint
ALTER TABLE "subject_parts" ADD COLUMN "parent_fk" integer;--> statement-breakpoint
ALTER TABLE "subjects" ADD COLUMN "rounding" double precision;--> statement-breakpoint
ALTER TABLE "subject_parts" ADD CONSTRAINT "subject_parts_parent_fk_subject_parts_id_fk" FOREIGN KEY ("parent_fk") REFERENCES "public"."subject_parts"("id") ON DELETE cascade ON UPDATE no action;