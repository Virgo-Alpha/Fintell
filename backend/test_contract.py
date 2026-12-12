import os
import tempfile
from pathlib import Path

import pytest
import yaml
from django.core.management import call_command


@pytest.mark.django_db
def test_generated_schema_matches_root_paths_methods_statuses_bodies_and_parameters():
    contract_path = Path(
        os.getenv(
            "OPENAPI_CONTRACT_PATH",
            Path(__file__).resolve().parents[1] / "openapi.yaml",
        )
    )
    assert contract_path.is_file()
    with tempfile.NamedTemporaryFile(suffix=".yaml") as generated_file:
        call_command(
            "spectacular", file=generated_file.name, validate=True, verbosity=0
        )
        generated = yaml.safe_load(Path(generated_file.name).read_text())
    contract = yaml.safe_load(contract_path.read_text())

    generated_paths = {
        path.removeprefix("/api/v1"): operations
        for path, operations in generated["paths"].items()
    }
    assert set(generated_paths) == set(contract["paths"])
    methods = {"get", "post", "patch", "delete"}
    for path, contract_operations in contract["paths"].items():
        for method, expected in contract_operations.items():
            if method not in methods:
                continue
            actual = generated_paths[path][method]
            assert set(actual["responses"]) == set(expected["responses"]), (
                path,
                method,
            )
            assert ("requestBody" in actual) == ("requestBody" in expected), (
                path,
                method,
            )
            expected_params = {
                (item["name"], item["in"]) for item in expected.get("parameters", [])
            }
            actual_params = {
                (item["name"], item["in"]) for item in actual.get("parameters", [])
            }
            assert expected_params == actual_params, (path, method)
