# Lab Booking API

The Lab Booking API lets students, staff and research groups reserve laboratory rooms and instruments from their own scripts. The web calendar uses the same service, so a reservation made in one place is visible in the other.

## Access

Every request carries a personal token in the `Authorization` header. Tokens are created on the student portal, under Developer Access, and expire after 90 days. A token has the same permissions as its owner, therefore it must not be shared or stored in a public repository. The service answers at `https://labs.montelume.example/v2`, and version 1 was switched off in March 2026.

## Creating a reservation

Send the room code, the start time and the duration in minutes. Times are expressed in UTC. The shortest reservation is 30 minutes and the longest is 240.

```http
POST /v2/reservations HTTP/1.1
Host: labs.montelume.example
Authorization: Bearer <token>
Content-Type: application/json

{"room": "T-031", "start": "2026-10-05T08:00:00Z", "minutes": 120, "people": 4}
```

The answer has status 201 and contains the reservation identifier, a string that starts with `rsv_`. New reservations are in the state `pending` until the laboratory manager accepts them. When the manager does nothing for 24 hours, the reservation is accepted automatically.

## Cancelling and changing

A reservation cannot be edited. To move it, delete it and create a new one. Cancelling is free up to 12 hours before the start; after that it is recorded as a missed session, and three of these in a semester suspend the account for 30 days.

```http
DELETE /v2/reservations/rsv_48213?reason=changed_plans HTTP/1.1
Host: labs.montelume.example
Authorization: Bearer <token>
```

## Errors

Errors are returned as JSON with a `code` and a `message`. The message is meant for people and may change, while the code is stable and can be used in scripts.

| Code | HTTP status | Meaning |
| --- | --- | --- |
| LB-1003 | 401 | Token missing or expired |
| LB-1017 | 403 | Safety training for the room not completed |
| LB-2009 | 409 | Room already reserved in that interval |
| LB-2014 | 422 | More people than the room can hold |
| LB-2021 | 422 | Duration outside the permitted range |
| LB-3005 | 429 | Too many requests in one minute |
| LB-9000 | 503 | Calendar under maintenance |

After LB-3005 the client should wait for the number of seconds given in the `Retry-After` header. The limit is 60 requests per minute for students and 300 for registered services.

## Notifications

A script can receive changes instead of asking for them repeatedly. Register an address with `POST /v2/hooks` and the service will send a message whenever a reservation is accepted, refused or cancelled. If the address does not answer, delivery is tried again five times over six hours, then the registration is disabled and its owner receives an email.

## Support

Problems with the service are reported to the laboratory systems team at Building T. Include the time of the request and the value of the `X-Request-Id` header. Questions about access to a specific laboratory should go to its manager, because the systems team cannot grant permissions.
