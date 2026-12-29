FROM node:22-alpine

WORKDIR /app

COPY server/package*.json ./
RUN npm install --production

COPY server/ ./
COPY public/ /app/public/
COPY src/config/ /app/src/config/

EXPOSE 5000

CMD ["node", "index.js"]
