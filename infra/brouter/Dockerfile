FROM eclipse-temurin:21-jre-alpine

ARG BROUTER_VERSION=1.7.10

RUN wget -q -O /tmp/b.zip https://github.com/abrensch/brouter/releases/download/v${BROUTER_VERSION}/brouter-${BROUTER_VERSION}.zip \
  && unzip -q /tmp/b.zip -d /tmp/b \
  && mkdir -p /brouter/customprofiles \
  && mv /tmp/b/brouter-${BROUTER_VERSION}/brouter-${BROUTER_VERSION}-all.jar /brouter/brouter.jar \
  && mv /tmp/b/brouter-${BROUTER_VERSION}/profiles2 /brouter/profiles2 \
  && rm -rf /tmp/b /tmp/b.zip \
  && adduser -D -H brouter \
  && chown -R brouter /brouter

COPY profiles/*.brf /brouter/profiles2/

USER brouter
EXPOSE 17777

HEALTHCHECK --interval=30s --timeout=10s --start-period=30s \
  CMD wget -q -O /dev/null "http://127.0.0.1:17777/brouter?lonlats=114.27,-8.4|114.29,-8.38&profile=mtb-short&format=geojson" || exit 1

CMD ["java", "-Xmx224m", "-Xss16m", "-DmaxRunningTime=60", "-cp", "/brouter/brouter.jar", "btools.server.RouteServer", "/segments", "/brouter/profiles2", "/brouter/customprofiles", "17777", "2", "0.0.0.0"]
