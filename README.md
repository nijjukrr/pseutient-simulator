# Pseutient Simulator

AI-assisted clinical education and pseudo-patient consultation simulator for medical students and faculty.

> **Educational Notice:** Pseutient Simulator is an educational simulation platform using fictional clinical scenarios. It is **not** a medical diagnosis, clinical decision support, or patient-care system. All five built-in scenarios are labelled **fictional and pending qualified faculty validation** until explicitly approved by a faculty reviewer.

## Quick Start

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

### Demo Credentials (Offline / Local Storage Mode)

- **Student:** `student@pseutient.demo` / `Demo123!`
- **Faculty:** `faculty@pseutient.demo` / `Demo123!`

## Scripts

- `npm run dev` — Start local development server
- `npm run test` — Run automated Vitest unit & integration checks
- `npm run build` — Type-check (`tsc -b`) and build production bundle (`vite build`)
- `npm run lint` — Run `oxlint`

## Implemented Capabilities

- **Demo Authentication & Role-Based Navigation:** Student and Faculty portals with persistent local demo sessions.
- **Five Fictional Clinical Scenarios:**
  1. Acute Right Lower Quadrant Abdominal Pain (`case-abdominal-pain`)
  2. Acute Fever, Dysuria & Flank Pain (`case-fever`)
  3. Unilateral Throbbing Headache with Visual Aura (`case-headache`)
  4. Progressive Dyspnoea & Expiratory Wheeze (`case-respiratory`)
  5. Polyuria, Polydipsia & Fatigue Consultation (`case-diabetes`)
- **Virtual Patient Consultation:** Deterministic history-taking engine with consistent progressive disclosure, refusal to leak diagnoses or fabricate exam/lab values, and optional server-side LLM proxy support (`VITE_LLM_PROXY_URL`).
- **Clinical Examination & Investigation Modules:** Predefined vital signs, focused exams, and searchable investigation catalogue with recorded timestamps.
- **Diagnosis & Deterministic Assessment Engine:** Weighted 6-category rubric (History 20%, Communication 15%, Examination 15%, Investigations 15%, Diagnostic Reasoning 20%, Management 15%) generating traceable provisional reports.
- **Faculty Portal:** Real calculated metrics, Case Management (create, edit, draft, approve/reject with explicit validation status), Student roster, and Simulation/Transcript inspection.
- **Interactive surgery prototypes:** Dissection Sim has a drag-based scalpel skin opening, a separate scissors pass through the model subcutaneous plane, a later scalpel pass through fascia, a retractor target near the incision, and probe/forceps selection over the Z-Anatomy abdominal atlas. Aneurysm Clipping has a schematic microscope scene with scissors, probe, dissector, clip, and visual check stages. Each scene has a stage checklist, mentor prompts, and reset controls.
- **Voice & 3D/XR Demonstrations:**
  - Browser Web Speech API input/playback with graceful fallback to text chat.
  - Anatomy Explorer with separate external male/female body views and a registered adult male Z-Anatomy atlas. The atlas contains real named organ, cardiovascular, nervous, skeletal, muscular, joint and lymphatic meshes. Search, mesh selection, system visibility, opacity, isolation, orbit, pan, zoom, camera presets and fullscreen are available.
  - X-Ray Mirror with live face, iris, jaw, hand, and estimated full-body skeletal overlays, plus a camera-free head and hand demo.
  - AR Demonstration (honest WebXR check + camera-overlay demonstration).
  - VR Demonstration (honest WebXR headset check + desktop 3D room preview).

## Guided surgery practice

Under Surgery, choose Respiratory, Brain, Heart or Body. Each section offers five exercises. Help displays a mint starting point, a dashed path and a white endpoint. Drag along the guide in a single stroke. Use Undo to repeat a task or Restart to begin again. Changing cases or modes clears the exercise.

Use `/#respiratory` to open the respiratory atlas after demo sign-in. The six supplied PNG illustrations in `public/thorax` have clickable regions, pan and magnification. **3D lungs** opens the separate breathing Z-Anatomy meshes. External and X-Ray add chest wall and translucent bone overlays for inspection. These views are illustrative and unvalidated. **Operate on lungs** opens freehand surface practice. The five guided thoracic cases use a simplified, shared procedural field. The other direct links are `/#brain`, `/#heart` and `/#body`.

Brain and Body open in a guided preview. Select **Start case** to begin. Use **Inspect target** to preview the exposed field at up to 3× magnification and **Resume practice** to return to your step. Layer switches open the preview. Labels return the field to 1× so the callouts fit. The procedure list follows your current step.

Heart opens in freehand practice. Use **Operate on brain** or **Operate on beating heart** to access the moving models. Drag the scalpel on a smooth part of the model. The camera focuses on the cut. Use Scissors between the rings three times, then Needle across the opening three times. Rotate, scroll to zoom, or slow or pause the pulse. Reset cut starts another incision. Switching modes clears it. These are illustrative surface effects on Z-Anatomy meshes without biomechanical tissue simulation. Choose **Guided cases** for the five exercises in each region.

Each exercise shares a guided opening, three scissors passes, two retractor pulls and three closing stitches. The target and intervening tasks vary by case. The instrument overlays and animated surfaces illustrate gesture progress. Body Surgery also offers **Atlas dissection** in the header.

## X-Ray Mirror

Open **XR Experiences → X-Ray Mirror** in either portal. Vite builds the separate viewer at `xray-mirror/index.html`. Only this view loads the anatomy data. Use localhost or HTTPS and allow camera access after pressing **Start camera**. **Open video** uses a local clip. The mirror does not request the microphone, save frames, or send video to a server.

- Start with **Fast** and **Full view** in even front lighting. **Auto-align** clears manual adjustments. **Fit to my face** fine-tunes the scale and offsets. **High detail** uses a larger tracking image.
- **Finger lens** follows the index fingertip. The circle clips the head separately from the hands. The pointer also controls the lens.
- **Body skeletal guide (live)** follows detected shoulder, limb, and hip landmarks and sketches a rib and pelvis guide. Step back until the body is in frame. The head overlay is clipped to the tracked face contour; these are educational estimates, not a scan of a person's bones.
- The first live session loads MediaPipe Tasks Vision 0.10.14 from jsDelivr or unpkg and model files from Google storage. The hand worker allows one outstanding frame and falls back to in-page inference when unsupported. The demo uses local models without camera access. Use **Stop camera** or leave the view to end the session.
- Exercise both eyes, jaw, turns and both hands in a real browser before judging alignment. Glasses, occlusion, dark scenes and low-powered hardware may affect tracking. This is an educational visualization based on reference anatomy, not an individual scan.

Adapted from [Hashem Al-Ghaili's X-Ray Mirror](https://github.com/Hashem-Al-Ghaili/xray-mirror) under MIT. The geometry in `xray-mirror/anatomy.bin` and `geometry.json` derives from BodyParts3D © The Database Center for Life Science, simplified and re-aligned upstream, licensed under [CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/). See the viewer credits for full notices.

## Known Limitations

- Local demo authentication and `localStorage` persistence are for demonstration only and not production security.
- Without `VITE_LLM_PROXY_URL` configured, patient conversation uses the deterministic topic-matching engine.
- AR/VR views depend on browser/device WebXR hardware; on standard desktop browsers they present clearly labelled camera-overlay and desktop 3D room previews.
- The Z-Anatomy atlas is an adult male reference. External body models are separate and are not registered to the atlas. Female internal anatomy, a transparent body overlay, cross sections, physiological animation and patient-specific organ findings are not implemented.
- The guided exercises use procedural models and prescribed paths. Surface movement and stitch placement are simplified visual effects. Tissue forces, knot mechanics and patient physiology are not simulated. The exercises have no clinical validation.
- The atlas includes components with non-commercial license terms. See [asset license notice](public/licenses/anatomy-assets.md) before redistributing it. Anatomical content remains pending qualified faculty validation.
