FROM flyway/flyway:13.15.0
COPY certs /flyway/certs
COPY migrations /flyway/migrations
COPY seed /flyway/seed
ENTRYPOINT ["/bin/sh", "-c"]
CMD ["flyway -locations=filesystem:/flyway/migrations migrate && flyway -locations=filesystem:/flyway/seed -table=flyway_seed_history -baselineOnMigrate=true migrate"]
