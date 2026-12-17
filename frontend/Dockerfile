FROM node:22-alpine AS build
WORKDIR /app
# Leave this empty by default. The frontend resolves the dedicated public API
# for jarvis.juninnzxtec.com.br while retaining /api for the desktop proxy and
# local development. Deployments may still override this argument explicitly.
ARG VITE_API_URL=
ENV VITE_API_URL=$VITE_API_URL
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
RUN npm install -g serve
COPY --from=build /app/dist ./dist
EXPOSE 5173
CMD ["serve", "-s", "dist", "-l", "5173"]

