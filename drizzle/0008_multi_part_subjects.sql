CREATE TABLE "subject_parts" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar NOT NULL,
	"weight" double precision DEFAULT 1 NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"subject_fk" integer NOT NULL,
	"userId" text,
	CONSTRAINT "subject_parts_subject_fk_name_unique" UNIQUE("subject_fk","name")
);
--> statement-breakpoint
ALTER TABLE "grades" ADD COLUMN "part_fk" integer;--> statement-breakpoint
ALTER TABLE "subject_parts" ADD CONSTRAINT "subject_parts_subject_fk_subjects_id_fk" FOREIGN KEY ("subject_fk") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subject_parts" ADD CONSTRAINT "subject_parts_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grades" ADD CONSTRAINT "grades_part_fk_subject_parts_id_fk" FOREIGN KEY ("part_fk") REFERENCES "public"."subject_parts"("id") ON DELETE set null ON UPDATE no action;