FROM node:22.23.4-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY public ./public
COPY src ./src
COPY server.js ./server.js
EXPOSE 3000
CMD ["node", "server.js"]
