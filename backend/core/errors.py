from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return response
    detail = response.data
    field_errors = {}
    if isinstance(detail, dict):
        for key, value in detail.items():
            field_errors[key] = [
                str(x) for x in (value if isinstance(value, list) else [value])
            ]
    message = (
        "Please correct the highlighted fields."
        if response.status_code == 400
        else str(detail.get("detail", "Request failed."))
        if isinstance(detail, dict)
        else "Request failed."
    )
    code = (
        "validation_error"
        if response.status_code == 400
        else "not_authenticated"
        if response.status_code == 401
        else "forbidden"
        if response.status_code == 403
        else "not_found"
        if response.status_code == 404
        else "rate_limited"
        if response.status_code == 429
        else "api_error"
    )
    response.data = {
        "code": code,
        "message": message,
        "field_errors": field_errors,
        "request_id": getattr(context.get("request"), "request_id", None),
    }
    return response
