from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from config import Settings  # noqa: E402
from model_loader import ArtifactRegistry  # noqa: E402


class TestConfigAndArtifactLoader(unittest.TestCase):
    def test_empty_artifacts_directory_returns_unavailable_state(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            cfg = Settings(artifacts_dir=Path(tmpdir))
            registry = ArtifactRegistry(cfg)
            state = registry.load_all()

            self.assertFalse(registry.has_any_model())
            self.assertFalse(registry.has_feature_schema())
            self.assertIsNone(registry.get_active_model_name())
            self.assertEqual(state.feature_list, [])
            self.assertEqual(state.threats, [])
            self.assertIsNone(state.model_performance)
            self.assertIsNone(state.dataset_analytics)
            self.assertIsNone(state.xai_global)

    def test_metadata_driven_feature_schema_loading_preserves_exact_order(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp_path = Path(tmpdir)
            metadata = {
                "schemaVersion": "kaggle-v1",
                "datasetName": "CIC-IDS-Collection",
                "features": [
                    {
                        "key": "custom_alpha",
                        "label": "Custom Alpha",
                        "description": "Arbitrary exported column",
                        "inputType": "integer",
                        "min": 0,
                        "max": 100,
                    },
                    "custom_beta",
                ],
            }
            (tmp_path / "feature_metadata.json").write_text(
                json.dumps(metadata), encoding="utf-8"
            )

            cfg = Settings(artifacts_dir=tmp_path)
            registry = ArtifactRegistry(cfg)
            registry.load_all()

            self.assertTrue(registry.has_feature_schema())
            self.assertEqual(len(registry.state.feature_list), 2)
            self.assertEqual(
                [f["key"] for f in registry.state.feature_list],
                ["custom_alpha", "custom_beta"],
            )
            self.assertEqual(registry.state.feature_list[0]["inputType"], "integer")
            self.assertEqual(registry.state.feature_list[1]["inputType"], "float")


if __name__ == "__main__":
    unittest.main()
