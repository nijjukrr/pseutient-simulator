# Anatomy and virtual surgery: codebase audit and architecture proposal

> Historical snapshot from the earlier surgery orientation branch state. See [the current dissection architecture review](dissection-architecture-review.md) for the later shared simulator and abdominal prototype audit.

**Audit date:** 25 December 2026
**Stable baseline:** `origin/main` at `d2c6428`
**Review branch:** `feature/anatomy-surgery-foundation`
**Status:** A separate Surgery route now provides an interactive operating theatre orientation. Incision, tissue exposure, instrument handling, and stitching remain unimplemented. This branch has not been deployed.

## What exists today

| Area | Evidence in repository | Current capability | Limit |
| --- | --- | --- | --- |
| App and rendering | `src/App.tsx`, `src/components/anatomy/AnatomyExplorer.tsx`, `package.json` | React, TypeScript, Vite, Three.js; Three scene, Draco GLBs, OrbitControls, ray selection, camera presets, zoom, full screen | One large explorer component mixes rendering, loading, selection, and UI state |
| External body | `public/models/anatomy-female.glb`, `anatomy-male.glb` | Separate male/female surface views and region selection | Each is a single skin shell; there are no addressable skin, fat, or fascia layers; neither shell is registered to the atlas |
| Internal anatomy | Seven GLBs in `public/models/atlas/` | Adult male reference atlas: visceral, cardiovascular, nervous, skeletal, muscular, joints, lymphatic | No female internal atlas or guaranteed registration to the external models; model files are grouped by system, not surgical tissue plane |
| Structure selection | `anatomyRegistry.ts`, `surfaceMapping.ts`, `AnatomyExplorer.tsx` | Search aliases, side and region classification, mesh raycasts, highlight, opacity, system visibility, isolation, details | IDs are derived from system and source names and can aggregate same-name meshes; descriptions and region mappings need clinical review |
| Learning | `src/data/scenarios.ts`, `src/engine/`, `src/services/storageAdapter.ts` | Five fictional consultation cases, deterministic conversation, examinations, reports, student/faculty demo | Consultation and assessment flow is separate from procedural training; no surgery stages or instrument actions |
| XR | `xray-mirror/`, `src/components/xr/` | X-Ray Mirror face/hand visualization, AR camera demo, VR room preview | Landmark overlays are reference visualizations, not personal scans or a surgical anatomy source |
| Surgery foundation | `src/components/surgery/SurgeryWorkspace.tsx`, `surgeryWorkspace.css` | Separate Surgery navigation, orbitable theatre, existing patient surface on table, illustrative doctor and nurse, camera views, surface inspection pointer, planned training path | Staff are scene illustrations; there is no cuttable tissue, actual instrument interaction, wound, stitch, or procedure assessment |
| Persistence | `authService.ts`, `storageAdapter.ts` | Demo sign-in and browser `localStorage` | No real multi-user backend, secure auth, server-side progress, or audit trail |
| Tests | `src/test/` | 19 current tests cover core logic, atlas assets and orientation, registry and surface mappings, mirror assets and route, camera projection geometry | No surgical interaction, tissue progression, visual regression, browser camera, performance, accessibility, or security test suite yet |

The last local build and 19 tests passed. Focused lint reported an existing `App.tsx` effect warning. The browser check verified the new route, patient model load, and surface selection. These results verify the foundation UI; they do not validate anatomical accuracy or surgical actions.

## Asset and licensing blockers

- `public/licenses/anatomy-assets.md` states that the bundled Z-Anatomy atlas includes **non-commercial components**. Commercial redistribution is not cleared. The X-Ray Mirror also carries BodyParts3D share-alike attribution.
- The external models and the internal atlas have different coordinate systems and are intentionally shown in separate modes. A cut through the external body cannot reveal reliably positioned atlas tissue without registration and a measured fit.
- The atlas has muscle, bone, nerve, vessel, and organ meshes, but it does not contain region-specific skin, subcutaneous fat, superficial fascia, deep fascia, incision margins, or validated cross sections.
- A medically grounded first surgery module therefore needs a **co-registered, licensed regional asset set**: intact surface; each exposed tissue plane; pre-authored opening/cutaway states; relevant structures; collision/interaction surfaces; anatomical landmark and depth metadata; and source/reviewer records.
- Full-body male and female internal support requires distinct, licensed and registered assets. Do not imply that the current male atlas is a female internal model.

## Architecture to build on the current stack

Keep React, TypeScript, Vite, and Three.js. A backend or React Three Fiber migration does not solve the asset problem and is not required for the first local educational prototype.

1. **Versioned anatomy manifest.** Define stable structure IDs independent of mesh display names. Record region, side, system, tissue plane, parent/child and related structures, GLB/mesh reference, transform, bounds, licence, provenance, review status, and text source. Generate an asset validation report that fails on duplicate IDs, missing meshes, invalid parent links, or unresolved licence metadata.
2. **Region scene package.** Add a `SurgicalRegionAsset` with all tissue planes in one registered coordinate frame. Load only the selected region. Keep the current whole-body explorer for orientation and navigation. Introduce a scene adapter that maps manifest IDs to selectable mesh groups and handles focus, opacity, isolation, and reset without altering unrelated structures.
3. **Procedure definition and state engine.** A typed procedure contains learning objectives, faculty-reviewed references, required assets, allowed instruments, ordered stages, action targets, feedback, and completion criteria. A finite state engine records actions and permits only transitions supported by the asset package. It never claims a clinical technique is validated just because an animation ran.
4. **Cutaway interaction.** For the first module, raycast the pointer onto a pre-authored skin interaction surface. Store the incision path in that surface's UV/region coordinates; use a shader mask or segmented mesh to open only the intended patch, then reveal the next pre-authored, registered tissue plane. Require supplied edge/cross-section meshes for a convincing open incision. Avoid subtracting arbitrary geometry from unrelated organs or hiding a whole body part on click. Free-form mesh booleans remain a later research option after performance and anatomical review.
5. **Workspace.** Add a Surgical Training route with an asset-aware left panel, large 3D scene, reviewed structure information panel, and a stage timeline. Show disabled actions with the missing asset/review reason. Preserve the current anatomy, consultation, X-Ray Mirror, and VR routes.
6. **Progress storage.** Use a versioned local session schema for a prototype. Add server persistence only when accounts, shared faculty review, cross-device progress, and access controls are specified. Keep camera/XR data separate from procedural records.

## Review gates and milestones

| Milestone | Deliverable | Gate before moving on |
| --- | --- | --- |
| A. Asset and content clearance | Chosen region, licence register, source references, faculty reviewer, co-registered GLBs and cutaway states | Asset rights and layer registration verified; no missing tissue plane represented as real anatomy |
| B. Scene foundation | Manifest validator, region loader, structure picking, labels, visibility, focus, reset | Mesh IDs resolve correctly; left/right orientation and structure isolation tests pass |
| C. First tissue module | Basic incision and layer exploration on the reviewed region | Pointer path stays on the intended surface; only the intended patch opens; cross sections and next layer align |
| D. Guided session | Instruments supported by assets, stage engine, feedback, report | Forward/back/reset/recovery and invalid-action tests pass; faculty reviews language |
| E. Expansion | Abdominal wall, thorax, appendectomy, closure modules one at a time | Each module has its own licensed assets, content review, and interaction tests |
| F. Release review | Browser, tablet, accessibility, performance, privacy and regression checks | Build/tests pass; target device and minimum frame-rate agreed and measured; qualified reviewer signs off |

Instrument identification can precede simulated instrument use. The six named instrument meshes and seven requested teaching modules should be added only where the appropriate region assets and reviewed content exist. An optional AI explanation panel should retrieve from approved structure metadata and cite it; it must not invent procedural claims.

## Immediate decisions needed

1. Pick the **first region and module**. Basic abdominal wall layer exploration is a practical candidate because the existing app already has an abdominal case, but it still needs new assets and review.
2. Supply or authorize sourcing of **licensed, co-registered tissue and cutaway assets**, including licence terms that fit the planned public deployment.
3. Name a **qualified anatomy/procedure reviewer** and the reference edition or curriculum to use for educational text and feedback.
4. Confirm the supported target hardware and whether this remains a local demo or needs real student accounts and faculty data.

No surgical geometry, incision simulation, procedure content, backend, or production deployment should be added before these choices and the first asset package are reviewable.
