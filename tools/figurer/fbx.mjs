// Leser en Rocketbox-figur (FBX) med FBXLoader fra Three.js og skriver rådata som bygg.py pakker.
// Bruk: node fbx.mjs <mappe med node_modules/three> <inn.fbx> <ut.json>
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { pathToFileURL } from 'url';
globalThis.window = globalThis.self = globalThis; globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) }; // teksturene leses av bygg.py
const [dir, src, out] = process.argv.slice(2), at = pathToFileURL(createRequire(path.resolve(dir, 'x.js')).resolve('three')).href.replace(/build\/.*/, '');
const { FBXLoader } = await import(at + 'examples/jsm/loaders/FBXLoader.js'), T = await import(at + 'build/three.module.js');
const b = fs.readFileSync(src), g = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); g.updateMatrixWorld(true);
const M = []; g.traverse((o) => o.isSkinnedMesh && M.push(o)); const m = M.sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count)[0], a = m.geometry, n = a.attributes.position.count, r = (v, k) => Math.round(v * k) / k;
const mat = new Uint8Array(n); for (const q of a.groups) mat.fill(q.materialIndex, q.start, q.start + q.count);
// Alt gis i bindestilling med y opp og z fram.
const V = new T.Vector3(), N = new T.Matrix3().getNormalMatrix(m.bindMatrix), pos = [], nor = []; for (let i = 0; i < n; i++) { V.fromBufferAttribute(a.attributes.position, i).applyMatrix4(m.bindMatrix); pos.push(r(V.x, 1e4), r(V.y, 1e4), r(V.z, 1e4)); V.fromBufferAttribute(a.attributes.normal, i).applyMatrix3(N).normalize(); nor.push(r(V.x, 1e3), r(V.y, 1e3), r(V.z, 1e3)); }
const bones = m.skeleton.bones.map((q, i) => ({ name: q.name, parent: q.parent?.name, p: V.setFromMatrixPosition(m.skeleton.boneInverses[i].clone().invert()).toArray() }));
const morph = {}, D = m.morphTargetDictionary || {}, base = a.attributes.position; for (const k in D) { const id = k.split('.').pop(); if (!/^(AA_VI|AK_)/.test(id)) continue; const q = a.morphAttributes.position[D[k]], w = []; for (let i = 0; i < n; i++) { V.fromBufferAttribute(q, i); if (!a.morphTargetsRelative) V.sub(new T.Vector3().fromBufferAttribute(base, i)); V.applyMatrix3(new T.Matrix3().setFromMatrix4(m.bindMatrix)); if (V.lengthSq() > 1e-6) w.push(i, r(V.x, 1e4), r(V.y, 1e4), r(V.z, 1e4)); } morph[id] = w; }
fs.writeFileSync(out, JSON.stringify({ mats: [].concat(m.material).map((q) => q.name), mat: [...mat], pos, nor, uv: Array.from(a.attributes.uv.array, (v) => r(v, 1e5)), si: [...a.attributes.skinIndex.array], sw: Array.from(a.attributes.skinWeight.array, (v) => r(v, 1e4)), bones, morph }));
console.log(path.basename(src), n / 3, 'trekanter', [].concat(m.material).map((q) => q.name).join(' '), M.length, 'mesher');
