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
- **Voice & 3D/XR Demonstrations:**
  - Browser Web Speech API input/playback with graceful fallback to text chat.
  - Anatomy Explorer with separate external male/female body views and a registered adult male Z-Anatomy atlas. The atlas contains real named organ, cardiovascular, nervous, skeletal, muscular, joint and lymphatic meshes. Search, mesh selection, system visibility, opacity, isolation, orbit, pan, zoom, camera presets and fullscreen are available.
  - AR Demonstration (honest WebXR check + camera-overlay demonstration).
  - VR Demonstration (honest WebXR headset check + desktop 3D room preview).

## Known Limitations

- Local demo authentication and `localStorage` persistence are for demonstration only and not production security.
- Without `VITE_LLM_PROXY_URL` configured, patient conversation uses the deterministic topic-matching engine.
- AR/VR views depend on browser/device WebXR hardware; on standard desktop browsers they present clearly labelled camera-overlay and desktop 3D room previews.
- The Z-Anatomy atlas is an adult male reference. External body models are separate and are not registered to the atlas. Female internal anatomy, a transparent body overlay, cross sections, physiological animation and patient-specific organ findings are not implemented.
- The atlas includes components with non-commercial license terms. See [asset license notice](public/licenses/anatomy-assets.md) before redistributing it. Anatomical content remains pending qualified faculty validation.
