-- AlterTable: Add patient_name column to recognition_history table
ALTER TABLE "recognition_history" ADD COLUMN "patient_name" TEXT DEFAULT '';