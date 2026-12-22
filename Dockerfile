FROM --platform=linux/amd64 emscripten/emsdk:3.1.6
WORKDIR /app
COPY . .
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000
CMD ["node", "server.mjs"]
