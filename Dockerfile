FROM node:24-bookworm-slim
WORKDIR /app
COPY vendor ./vendor
COPY model ./model
COPY server.mjs index.html detect.mjs test.mjs LICENSE ./
RUN mkdir -p /data /etc/sofia-drop && chown node:node /data && chmod -R a+rX /app
USER node
RUN node test.mjs
WORKDIR /data
EXPOSE 8445
CMD ["node","/app/server.mjs"]
