CREATE TABLE "Job" (
  "id" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "profileId" TEXT NOT NULL,
  "originalName" TEXT,
  "originalPath" TEXT NOT NULL,
  "previewPath" TEXT,
  "report" JSONB,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PrintProfile" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "config" JSONB NOT NULL,
  "isBuiltin" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "PrintProfile_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PrintProfile_slug_key" ON "PrintProfile"("slug");
