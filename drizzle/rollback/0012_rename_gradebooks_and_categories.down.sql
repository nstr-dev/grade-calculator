BEGIN;

ALTER TABLE "grades" RENAME CONSTRAINT "grades_category_fk_subject_categories_id_fk" TO "grades_part_fk_subject_parts_id_fk";
ALTER TABLE "grades" RENAME COLUMN "category_fk" TO "part_fk";
ALTER TABLE "subject_categories" RENAME CONSTRAINT "subject_categories_subject_fk_name_unique" TO "subject_parts_subject_fk_name_unique";
ALTER TABLE "subject_categories" RENAME CONSTRAINT "subject_categories_userId_user_id_fk" TO "subject_parts_userId_user_id_fk";
ALTER TABLE "subject_categories" RENAME CONSTRAINT "subject_categories_subject_fk_subjects_id_fk" TO "subject_parts_subject_fk_subjects_id_fk";
ALTER TABLE "subject_categories" RENAME CONSTRAINT "subject_categories_parent_fk_subject_categories_id_fk" TO "subject_parts_parent_fk_subject_parts_id_fk";
ALTER INDEX IF EXISTS "subject_categories_pkey" RENAME TO "subject_parts_pkey";
ALTER SEQUENCE IF EXISTS "subject_categories_id_seq" RENAME TO "subject_parts_id_seq";
ALTER TABLE "subject_categories" RENAME TO "subject_parts";

ALTER TABLE "archivedata" RENAME COLUMN "gradebook" TO "category";
ALTER TABLE "grades" RENAME CONSTRAINT "grades_gradebook_fk_gradebooks_id_fk" TO "grades_category_fk_categories_id_fk";
ALTER TABLE "grades" RENAME COLUMN "gradebook_fk" TO "category_fk";
ALTER TABLE "subjects" RENAME CONSTRAINT "subjects_userId_name_gradebook_fk_unique" TO "subjects_userId_name_category_fk_unique";
ALTER TABLE "subjects" RENAME CONSTRAINT "subjects_gradebook_fk_gradebooks_id_fk" TO "subjects_category_fk_categories_id_fk";
ALTER TABLE "subjects" RENAME COLUMN "gradebook_fk" TO "category_fk";
ALTER TABLE "gradebooks" RENAME CONSTRAINT "gradebooks_userId_name_unique" TO "categories_userId_name_unique";
ALTER TABLE "gradebooks" RENAME CONSTRAINT "gradebooks_userId_user_id_fk" TO "categories_userId_user_id_fk";
ALTER INDEX IF EXISTS "gradebooks_pkey" RENAME TO "categories_pkey";
ALTER SEQUENCE IF EXISTS "gradebooks_id_seq" RENAME TO "categories_id_seq";
ALTER TABLE "gradebooks" RENAME TO "categories";

DELETE FROM "drizzle"."__drizzle_migrations" WHERE "created_at" = 1797127325214;

COMMIT;
