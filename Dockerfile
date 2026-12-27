FROM node:24-slim
WORKDIR /app
COPY agent.mjs tms.mjs server.mjs index.html storage.mjs eval-keys.mjs ./
ENV NODE_ENV=production DATA_DIR=/app/data PORT=3000
EXPOSE 3000
CMD ["node", "server.mjs"]

