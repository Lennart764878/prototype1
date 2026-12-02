FROM gradle:8.14-jdk21 AS build
WORKDIR /app

COPY build.gradle ./
COPY src ./src

RUN gradle jar --no-daemon


#------------------------------------------------------------
FROM eclipse-temurin:21-jre
WORKDIR /app

COPY --from=build /app/build/libs/OrderApp.jar app.jar
COPY client ./client

EXPOSE 8080

CMD ["java", "-jar", "app.jar"]
