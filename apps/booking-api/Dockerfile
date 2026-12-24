FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/validation/package.json packages/validation/
COPY apps/booking-api/package.json apps/booking-api/
COPY database/package.json database/
RUN npm install --workspaces --if-present
COPY . .
RUN npx prisma@5.22.0 generate --schema=database/prisma/schema.prisma
RUN npm --workspace=packages/shared-types run build && npm --workspace=packages/validation run build && npm --workspace=apps/booking-api run build
USER node
EXPOSE 4000
CMD ["node", "apps/booking-api/dist/server.js"]
