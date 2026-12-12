from uuid import uuid4
import os

import schemathesis


@schemathesis.hook
def before_call(ctx, case, **kwargs):
    case.headers["Cookie"] = os.environ["SCHEMATHESIS_COOKIE"]
    case.headers["X-CSRFToken"] = os.environ["SCHEMATHESIS_CSRF_TOKEN"]
    path = ctx.operation.path
    if path == "/auth/register/":
        suffix = uuid4().hex
        password = "9V!qR#7zP@2m"
        case.body = {
            "username": f"schemathesis-{suffix}",
            "email": f"ci-{suffix}@example.invalid",
            "display_name": "CI API check",
            "password": password,
            "password_confirm": password,
        }
    elif path == "/posts/":
        case.body = {
            "title": f"CI contract check {uuid4().hex}",
            "content": "Temporary post created by the isolated CI contract check.",
            "tags": ["ci-contract"],
        }
    elif "{slug}" in path:
        case.path_parameters["slug"] = "editorial-checklists-for-distributed-teams"
