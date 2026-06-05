FROM node:22-bookworm

RUN apt-get update && apt-get install -y \
  poppler-utils \
  qpdf \
  ghostscript \
  mupdf-tools \
  imagemagick \
  exiftool \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npx prisma generate

CMD ["npm", "run", "dev:api"]
