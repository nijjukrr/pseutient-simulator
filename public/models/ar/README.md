AR overlay assets
=================

- `holistic_landmarker.task`: MediaPipe Holistic Landmarker model from https://storage.googleapis.com/mediapipe-models/holistic_landmarker/holistic_landmarker/float16/latest/holistic_landmarker.task (SHA-256 `e2dab61191e2dcd0a15f943d8e3ed1dce13c82dfa597b9dd39f562975a50c3f8`).
- `pose_landmarker_lite.task`: MediaPipe Pose Landmarker Lite model from https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task. Used by the X-Ray Mirror full body guide.
- `wasm/vision_wasm*`: MediaPipe Tasks Vision 1.5.0 runtime from the `@mediapipe/tasks-vision` npm package. See `LICENSE` and `NOTICE`.

All inference runs in the browser. Camera frames are not uploaded by this feature.
