# The built site on a small web server. Run "npm run build" first.
FROM nginx:alpine
LABEL org.opencontainers.image.source="https://github.com/Faryaan-Khan/The-Last-Night"
LABEL org.opencontainers.image.description="The Last Night, the portfolio of Faryaan Khan"
COPY dist /usr/share/nginx/html
