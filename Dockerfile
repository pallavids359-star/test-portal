FROM node:24-slim
WORKDIR /app
COPY backend/package*.json backend/
RUN cd backend && npm ci --omit=dev
COPY . .
ENV DATA_DIR=/data HTTPS=1
VOLUME /data
EXPOSE 3000
CMD ["node", "backend/server.js"]
