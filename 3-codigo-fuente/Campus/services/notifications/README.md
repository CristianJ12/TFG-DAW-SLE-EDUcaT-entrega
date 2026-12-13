# EDUcaT notifications

Internal Spring Boot service with its own PostgreSQL database. It stores fictional review alerts, not email or banking information.

## Interface

- `GET /health`: minimal public health.
- `POST /internal/events`: `X-Service-Token`, event ID, recipient ID, title and body. Matching repeated event IDs return the existing alert; conflicting payloads return 409.
- `GET /internal/notifications?recipientId=...`: service-token protected recipient inbox.
- `POST /internal/notifications/{id}/read?recipientId=...`: service-token protected, rejects another recipient's alert.

The backend authenticates the browser and supplies the recipient. This service has no public host port. Browser SSE is provided by the backend facade, not by this service.

## Build and checks

`docker build -t educat-notifications:review services/notifications` from the repository root runs Maven tests before packaging. Host Maven is not required. Runtime requires `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` and `SERVICE_TOKEN`; never commit their values.

Use the [Compose startup guide](../../infrastructure/demo-fixtures/README.md) with a dedicated PostgreSQL database. The Campus candidate report records the checks for publishing, recipient access, marking alerts as read and restoring a synthetic notification.
