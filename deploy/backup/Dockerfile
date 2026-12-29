FROM postgres:18-alpine
RUN apk add --no-cache age rclone tar && mkdir -p /backups && chown postgres:postgres /backups
COPY --chmod=755 *.sh /usr/local/bin/
USER postgres
ENTRYPOINT []
CMD ["schedule.sh"]
