import { describe, expect, it } from 'vitest';
import {
  classifyAtlasSystem,
  formatDisplayName,
  getAliasesForName,
  inferSide,
  INTERNAL_SYSTEMS,
  matchesAnatomyQuery,
} from '../components/anatomy/anatomyRegistry';
import { SURFACE_REGIONS, surfaceCandidates } from '../components/anatomy/surfaceMapping';

describe('sex-calibrated external anchor accuracy', () => {
  it('uses distinct measured coordinates for Female vs Male poses and maintains patient L/R side', () => {
    const byId = (id: string) => SURFACE_REGIONS.find((r) => r.id === id)!;

    // Measured nose tip differs between the two GLBs
    expect(byId('nose').anchors.Female.y).toBeCloseTo(0.84, 2);
    expect(byId('nose').anchors.Male.y).toBeCloseTo(0.90, 2);

    // Patient left is +X (> 0.5), patient right is -X (< 0.5)
    expect(byId('left-eye').anchors.Female.x).toBeGreaterThan(0.5);
    expect(byId('right-eye').anchors.Female.x).toBeLessThan(0.5);
    expect(byId('left-ear').anchors.Female.view).toBe('left');
    expect(byId('right-ear').anchors.Female.view).toBe('right');

    // Shoulders sit below the head/neck on both models
    expect(byId('right-shoulder').anchors.Female.y).toBeLessThan(byId('throat').anchors.Female.y);
    expect(byId('right-shoulder').anchors.Male.y).toBeLessThan(byId('throat').anchors.Male.y);

    // Calves sit below knees and above feet on both models
    expect(byId('left-calf').anchors.Female.y).toBeLessThan(byId('left-knee').anchors.Female.y);
    expect(byId('left-calf').anchors.Female.y).toBeGreaterThan(byId('left-foot').anchors.Female.y);

    // Clicking calibrated anchor hits the matching region in surfaceCandidates
    expect(surfaceCandidates(0.528, 0.868, 'front', 'Female').some((r) => r.id === 'left-eye')).toBe(true);
    expect(surfaceCandidates(0.472, 0.868, 'front', 'Female').some((r) => r.id === 'right-eye')).toBe(true);
    expect(surfaceCandidates(0.585, 0.165, 'back', 'Female').some((r) => r.id === 'left-calf')).toBe(true);
    expect(surfaceCandidates(0.355, 0.735, 'front', 'Female').some((r) => r.id === 'right-shoulder')).toBe(true);
  });
});

describe('centralized anatomy registry', () => {
  it('classifies visceral meshes into respiratory, digestive, urinary, and reproductive systems', () => {
    expect(classifyAtlasSystem('visceral', 'Inferior lobe of right lung')).toBe('respiratory');
    expect(classifyAtlasSystem('visceral', 'Mucosa of nasal cavity')).toBe('respiratory');
    expect(classifyAtlasSystem('visceral', 'Stomach')).toBe('digestive');
    expect(classifyAtlasSystem('visceral', 'Vermiform appendix')).toBe('digestive');
    expect(classifyAtlasSystem('visceral', 'Kidney.l')).toBe('urinary');
    expect(classifyAtlasSystem('visceral', 'Urinary bladder')).toBe('urinary');
    expect(classifyAtlasSystem('visceral', 'Prostate')).toBe('reproductive');
    expect(classifyAtlasSystem('cardiovascular', 'Left ventricle')).toBe('cardiovascular');
  });

  it('formats patient left/right names and infers sides accurately', () => {
    expect(formatDisplayName('Kidney.l')).toBe('Left Kidney');
    expect(formatDisplayName('Testis.r')).toBe('Right Testis');
    expect(inferSide('Kidney.l')).toBe('left');
    expect(inferSide('Right lung')).toBe('right');
    expect(inferSide('Stomach')).toBe('midline');
  });

  it('supports common-name alias search across systems', () => {
    const aliases = getAliasesForName('Oesophagus');
    expect(aliases).toContain('gullet');
    expect(
      matchesAnatomyQuery({ name: 'Oesophagus', aliases }, 'gullet')
    ).toBe(true);
    expect(
      matchesAnatomyQuery({ name: 'Left eye', aliases: ['eye', 'orbit'] }, 'eye')
    ).toBe(true);
    expect(INTERNAL_SYSTEMS).toHaveLength(10);
  });

  it('organizes external surface anatomy across all 4 body regions with left/right precision', () => {
    const regions = new Set(SURFACE_REGIONS.map((r) => r.bodyRegion));
    expect(regions.has('head_face')).toBe(true);
    expect(regions.has('neck_throat')).toBe(true);
    expect(regions.has('upper_body')).toBe(true);
    expect(regions.has('lower_body')).toBe(true);
    expect(SURFACE_REGIONS.some((r) => r.id === 'left-eye' && r.side === 'left')).toBe(true);
    expect(SURFACE_REGIONS.some((r) => r.id === 'right-eye' && r.side === 'right')).toBe(true);
    expect(SURFACE_REGIONS.some((r) => r.id === 'left-ear' && r.side === 'left')).toBe(true);
    expect(SURFACE_REGIONS.some((r) => r.id === 'right-ear' && r.side === 'right')).toBe(true);
    expect(SURFACE_REGIONS.some((r) => r.id === 'nose')).toBe(true);
    expect(SURFACE_REGIONS.some((r) => r.id === 'right-knee')).toBe(true);
    expect(SURFACE_REGIONS.some((r) => r.id === 'left-foot')).toBe(true);
  });
});
