# Serve o site estático (site/) com nginx.
#   docker build -t deficit-creches-rio .
#   docker run -d --name deficit-creches-rio -p 8080:80 deficit-creches-rio
#   abra http://localhost:8080
FROM nginx:1.27-alpine

COPY site/ /usr/share/nginx/html/

EXPOSE 80
