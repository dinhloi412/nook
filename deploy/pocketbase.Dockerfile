FROM alpine:3.22 AS download
ARG PB_VERSION=0.39.5
ARG TARGETARCH=amd64
RUN apk add --no-cache curl unzip ca-certificates
WORKDIR /download
RUN curl -fsSL --connect-timeout 15 --max-time 180 --retry 3 "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip" -o pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip \
 && curl -fsSL --connect-timeout 15 --max-time 60 --retry 3 "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/checksums.txt" -o checksums.txt \
 && grep "pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip$" checksums.txt | sha256sum -c - \
 && unzip pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip pocketbase

FROM alpine:3.22
RUN apk add --no-cache ca-certificates tzdata && addgroup -g 10001 nook && adduser -D -u 10001 -G nook nook
COPY --from=download /download/pocketbase /usr/local/bin/pocketbase
COPY backend/pb_hooks /app/pb_hooks
COPY backend/pb_migrations /app/pb_migrations
RUN mkdir -p /app/pb_data /app/pb_public && chown nook:nook /app/pb_data
USER 10001:10001
WORKDIR /app
EXPOSE 8090
HEALTHCHECK --interval=20s --timeout=3s --start-period=15s CMD wget -q -O /dev/null http://127.0.0.1:8090/api/health || exit 1
ENTRYPOINT ["pocketbase"]
CMD ["serve", "--http=0.0.0.0:8090", "--dir=/app/pb_data", "--migrationsDir=/app/pb_migrations", "--hooksDir=/app/pb_hooks", "--publicDir=/app/pb_public", "--hooksWatch=false"]
