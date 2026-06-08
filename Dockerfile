FROM node:22-bookworm AS build

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npx prisma generate && npm run build && npm prune --omit=dev

FROM node:22-bookworm AS runtime

RUN apt-get update && apt-get install -y --no-install-recommends \
  poppler-utils \
  qpdf \
  ghostscript \
  mupdf-tools \
  imagemagick \
  exiftool \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /app/package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
COPY public ./public

RUN mkdir -p /app/uploads && chown -R node:node /app

USER node

CMD ["npm", "run", "start:api"]
