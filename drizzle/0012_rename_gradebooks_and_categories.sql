ALTER TABLE "categories" RENAME TO "gradebooks";--> statement-breakpoint
ALTER SEQUENCE IF EXISTS "categories_id_seq" RENAME TO "gradebooks_id_seq";--> statement-breakpoint
ALTER INDEX IF EXISTS "categories_pkey" RENAME TO "gradebooks_pkey";--> statement-breakpoint
ALTER TABLE "gradebooks" RENAME CONSTRAINT "categories_userId_user_id_fk" TO "gradebooks_userId_user_id_fk";--> statement-breakpoint
ALTER TABLE "gradebooks" RENAME CONSTRAINT "categories_userId_name_unique" TO "gradebooks_userId_name_unique";--> statement-breakpoint
ALTER TABLE "subjects" RENAME COLUMN "category_fk" TO "gradebook_fk";--> statement-breakpoint
ALTER TABLE "subjects" RENAME CONSTRAINT "subjects_category_fk_categories_id_fk" TO "subjects_gradebook_fk_gradebooks_id_fk";--> statement-breakpoint
ALTER TABLE "subjects" RENAME CONSTRAINT "subjects_userId_name_category_fk_unique" TO "subjects_userId_name_gradebook_fk_unique";--> statement-breakpoint
ALTER TABLE "grades" RENAME COLUMN "category_fk" TO "gradebook_fk";--> statement-breakpoint
ALTER TABLE "grades" RENAME CONSTRAINT "grades_category_fk_categories_id_fk" TO "grades_gradebook_fk_gradebooks_id_fk";--> statement-breakpoint
ALTER TABLE "archivedata" RENAME COLUMN "category" TO "gradebook";--> statement-breakpoint
ALTER TABLE "subject_parts" RENAME TO "subject_categories";--> statement-breakpoint
ALTER SEQUENCE IF EXISTS "subject_parts_id_seq" RENAME TO "subject_categories_id_seq";--> statement-breakpoint
ALTER INDEX IF EXISTS "subject_parts_pkey" RENAME TO "subject_categories_pkey";--> statement-breakpoint
ALTER TABLE "subject_categories" RENAME CONSTRAINT "subject_parts_parent_fk_subject_parts_id_fk" TO "subject_categories_parent_fk_subject_categories_id_fk";--> statement-breakpoint
ALTER TABLE "subject_categories" RENAME CONSTRAINT "subject_parts_subject_fk_subjects_id_fk" TO "subject_categories_subject_fk_subjects_id_fk";--> statement-breakpoint
ALTER TABLE "subject_categories" RENAME CONSTRAINT "subject_parts_userId_user_id_fk" TO "subject_categories_userId_user_id_fk";--> statement-breakpoint
ALTER TABLE "subject_categories" RENAME CONSTRAINT "subject_parts_subject_fk_name_unique" TO "subject_categories_subject_fk_name_unique";--> statement-breakpoint
ALTER TABLE "grades" RENAME COLUMN "part_fk" TO "category_fk";--> statement-breakpoint
ALTER TABLE "grades" RENAME CONSTRAINT "grades_part_fk_subject_parts_id_fk" TO "grades_category_fk_subject_categories_id_fk";
