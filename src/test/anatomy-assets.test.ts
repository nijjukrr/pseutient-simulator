/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function atlasNodes(system: string): { name: string; translation?: number[] }[] {
  const buffer = readFileSync(`public/models/atlas/${system}.glb`);
  expect(buffer.toString('utf8', 0, 4)).toBe('glTF');
  const jsonLength = buffer.readUInt32LE(12);
  const document = JSON.parse(buffer.toString('utf8', 20, 20 + jsonLength));
  return document.nodes;
}

describe('registered atlas assets', () => {
  it('contains actual named organ and skeletal meshes', () => {
    const visceral = atlasNodes('visceral').map((node) => node.name);
    const cardiovascular = atlasNodes('cardiovascular').map((node) => node.name);
    const skeletal = atlasNodes('skeletal').map((node) => node.name);
    for (const name of ['Stomach', 'Liver', 'Inferior lobe of left lung', 'Inferior lobe of right lung', 'Urinary bladder', 'Kidney.l', 'Kidney.r']) expect(visceral).toContain(name);
    for (const name of ['Left ventricle', 'Right ventricle', 'Ascending aorta']) expect(cardiovascular).toContain(name);
    expect(skeletal).toContain('Body of sternum');
    expect(atlasNodes('muscular').length).toBeGreaterThan(100);
    expect(atlasNodes('joints').length).toBeGreaterThan(10);
    expect(atlasNodes('lymphatic').length).toBeGreaterThan(10);
  });

  it('retains the atlas patient-side orientation and kidney height relationship', () => {
    const nodes = atlasNodes('visceral');
    const at = (name: string) => nodes.find((node) => node.name === name)?.translation;
    expect(at('Stomach')![0]).toBeGreaterThan(0); // patient's left, viewer's right
    expect(at('Liver')![0]).toBeLessThan(0); // patient's right, viewer's left
    expect(at('Kidney.l')![1]).toBeGreaterThan(at('Kidney.r')![1]);
  });
});
