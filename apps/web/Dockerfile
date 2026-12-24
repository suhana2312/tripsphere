FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY apps/web/package.json apps/web/
RUN npm install --workspace=apps/web
COPY apps/web apps/web
RUN npm --workspace=apps/web run build
USER node
EXPOSE 3000
CMD ["npm", "--workspace=apps/web", "run", "start"]
