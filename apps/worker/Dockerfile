FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY apps/worker/package.json apps/worker/
COPY database/package.json database/
RUN npm install --workspaces --if-present
COPY . .
RUN npx prisma@5.22.0 generate --schema=database/prisma/schema.prisma
RUN npm --workspace=apps/worker run build
USER node
CMD ["node", "apps/worker/dist/worker.js"]
