// Bölge nesneleri (binalar, ağaçlar, çitler...) — CN3ShapeMgr/CN3Shape/CN3SPart karşılığı
// Aynı mesh+doku+malzemeyi paylaşan parçalar tek InstancedMesh ile çizilir.
import * as THREE from '../vendor/three.module.min.js';
import { decodeDXT, joinDXT } from './dxt.js';
import { mipChain } from './mips.js';

const RF = { ALPHA: 0x1, NOFOG: 0x2, DOUBLE: 0x4, BOARD_Y: 0x8, WINDY: 0x20, NOLIGHT: 0x40, NOZWRITE: 0x100 };
// D3DBLEND → three
const BLEND = { 1: THREE.ZeroFactor, 2: THREE.OneFactor, 3: THREE.SrcColorFactor, 4: THREE.OneMinusSrcColorFactor, 5: THREE.SrcAlphaFactor, 6: THREE.OneMinusSrcAlphaFactor, 7: THREE.DstAlphaFactor, 8: THREE.OneMinusDstAlphaFactor, 9: THREE.DstColorFactor, 10: THREE.OneMinusDstColorFactor };

export async function loadObjects(base, renderer, onProgress = () => {}) {
  const r = await fetch(`${base}/objects/meta.json`);
  if (!r.ok) return null;
  const meta = await r.json();
  onProgress('Nesne verisi indiriliyor…');
  const get = (n) => fetch(`${base}/objects/${n}`).then((x) => { if (!x.ok) throw new Error(n + ' ' + x.status); return x.arrayBuffer(); });
  const texParts = meta.texParts ? meta.texParts.map((_, i) => get(`tex.${i}.bin`)) : [get('tex.bin')];   // 8 MB parçalar
  const [meshBuf, instBuf, ...parts] = await Promise.all([get('mesh.bin'), get('inst.bin'), ...texParts]);
  const texBuf = parts.length === 1 ? parts[0] : concat(parts);
  const s3tc = renderer.extensions.has('WEBGL_compressed_texture_s3tc');

  // alfa testli (harmanlanmayan) dokular: mip'lerde kapsama korunur (DXT3 yaprak/duvar cutoutları dahil)
  const alphaTest = new Set(meta.groups.filter((g) => g.tex >= 0 && !(g.flags & RF.NOZWRITE) && !(g.src === 2 && g.dst === 2)).map((g) => g.tex));
  let done = 0;
  onProgress(`Dokular hazırlanıyor (0/${meta.textures.length})…`);
  const maxAniso = Math.min(16, renderer?.capabilities?.getMaxAnisotropy?.() || 8);
  const textures = await Promise.all(meta.textures.map(async (t, i) => {
    const [off, len] = t.top, top = new Uint8Array(texBuf, off, len);
    let tex;
    if (s3tc) {
      const fmt = t.fmt === 'dxt1' ? (t.alpha ? THREE.RGBA_S3TC_DXT1_Format : THREE.RGB_S3TC_DXT1_Format)
        : t.fmt === 'dxt3' ? THREE.RGBA_S3TC_DXT3_Format : THREE.RGBA_S3TC_DXT5_Format;
      const single = () => [{ data: meta.texSplit ? joinDXT(top, t.fmt) : top, width: t.w, height: t.h }];
      const mips = t.mips
        ? await mipChain(top, t.fmt, t.w, t.h, { split: meta.texSplit, punch: t.fmt === 'dxt1' && t.alpha, cutoff: t.alpha && alphaTest.has(i) ? 64 : 0 }).catch(single)
        : single();
      tex = new THREE.CompressedTexture(mips, t.w, t.h, fmt);
      tex.minFilter = mips.length > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    } else {
      const rgba = decodeDXT(meta.texSplit ? joinDXT(top, t.fmt) : top, t.fmt, t.w, t.h);
      tex = new THREE.DataTexture(rgba, t.w, t.h, THREE.RGBAFormat);
      tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
    }
    tex.flipY = false;                       // D3D UV başlangıcı sol üst
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.name = t.name || '';
    tex.needsUpdate = true;
    if (++done % 40 === 0) onProgress(`Dokular hazırlanıyor (${done}/${meta.textures.length})…`);
    return tex;
  }));

  // Maksimum örnek ölçeğini hesapla (mesafe/şerit ölçeği için)
  const instF32 = new Float32Array(instBuf);
  const meshScales = new Float32Array(meta.meshes.length);
  for (const grp of meta.groups) {
    const [off, cnt] = grp.inst;
    for (let k = 0; k < cnt; k++) {
      const o = (off >> 2) + k * 16;
      const sx = Math.hypot(instF32[o], instF32[o + 1], instF32[o + 2]);
      const sy = Math.hypot(instF32[o + 4], instF32[o + 5], instF32[o + 6]);
      const sz = Math.hypot(instF32[o + 8], instF32[o + 9], instF32[o + 10]);
      const sc = Math.max(sx, sy, sz);
      if (sc > meshScales[grp.mesh]) meshScales[grp.mesh] = sc;
    }
  }

  /** Bozuk CN3PMesh LOD çökmesi artifaktlarını (0 alanlı/çift-yüz çakışan üçgenler, gömülü uçların açtığı delikler,
   *  dev çapraz parçalar ve tek piksele çökmüş barkod UV'ler) temizle ve onar. */
  const buildRepairedGeo = (m, scale) => {
    const n = m.n;
    const pos = new Int16Array(meshBuf, m.p, n * 3);
    const nrm = new Int8Array(meshBuf, m.nr, n * 3);
    const uvSrc = new Float32Array(meshBuf, m.u, n * 2);
    const idx = new Uint16Array(new Uint16Array(meshBuf, m.i[0], m.i[1]));

    const vx = new Float32Array(n), vy = new Float32Array(n), vz = new Float32Array(n);
    const nxA = new Float32Array(n), nyA = new Float32Array(n), nzA = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      vx[i] = pos[i * 3] / 32767; vy[i] = pos[i * 3 + 1] / 32767; vz[i] = pos[i * 3 + 2] / 32767;
      const nl = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]) || 1;
      nxA[i] = nrm[i * 3] / nl; nyA[i] = nrm[i * 3 + 1] / nl; nzA[i] = nrm[i * 3 + 2] / nl;
    }

    const triKey = (a, b, c) => {
      let t;
      if (a > b) { t = a; a = b; b = t; }
      if (b > c) { t = b; b = c; c = t; }
      if (a > b) { t = a; a = b; b = t; }
      return a * 4294967296 + b * 65536 + c;
    };

    // Sağlam 2D üçgenlerden medyan UV yoğunluğunu ölç (uv / local birim; 1D çizgiye çökmüş UV'leri hariç tut)
    const rates = [], fallbackRates = [];
    for (let k = 0; k < idx.length; k += 3) {
      const a = idx[k], b = idx[k + 1], c = idx[k + 2];
      const e1x = vx[b] - vx[a], e1y = vy[b] - vy[a], e1z = vz[b] - vz[a];
      const e2x = vx[c] - vx[a], e2y = vy[c] - vy[a], e2z = vz[c] - vz[a];
      const cx = e1y * e2z - e1z * e2y, cy = e1z * e2x - e1x * e2z, cz = e1x * e2y - e1y * e2x;
      const twoA = Math.hypot(cx, cy, cz);
      if (twoA < 1e-6) continue;
      const fnx = cx / twoA, fny = cy / twoA, fnz = cz / twoA;
      const c2x = e2y * fnz - e2z * fny, c2y = e2z * fnx - e2x * fnz, c2z = e2x * fny - e2y * fnx;
      const n1x = fny * e1z - fnz * e1y, n1y = fnz * e1x - fnx * e1z, n1z = fnx * e1y - fny * e1x;
      const du1 = uvSrc[b * 2] - uvSrc[a * 2], dv1 = uvSrc[b * 2 + 1] - uvSrc[a * 2 + 1];
      const du2 = uvSrc[c * 2] - uvSrc[a * 2], dv2 = uvSrc[c * 2 + 1] - uvSrc[a * 2 + 1];
      const gu = Math.hypot(du1 * c2x + du2 * n1x, du1 * c2y + du2 * n1y, du1 * c2z + du2 * n1z) / twoA;
      const gv = Math.hypot(dv1 * c2x + dv2 * n1x, dv1 * c2y + dv2 * n1y, dv1 * c2z + dv2 * n1z) / twoA;
      const uvArea = Math.abs(du1 * dv2 - du2 * dv1);
      if (uvArea / twoA > 0.15) rates.push(Math.sqrt(uvArea / twoA));
      else if (gu > 0.2 && gv > 0.2) fallbackRates.push(Math.sqrt(gu * gv));
    }
    const rateList = rates.length ? rates : fallbackRates;
    rateList.sort((a, b) => a - b);
    const medRate = rateList.length ? rateList[rateList.length >> 1] : 0;
    const baseRate = Math.max(medRate, scale > 1 ? 0.095 * scale : 0.22);

    // Pass B & C: dejenere / z-fight ikiz / dev çapraz parçaları ayıkla, 1D-çizgi ve barkod UV'leri düzlemsel projeksiyonla onar
    const outIdx = [];
    const extraPos = [], extraNrm = [], extraUv = [];
    const filterSeen = new Set();
    for (let k = 0; k < idx.length; k += 3) {
      let a = idx[k], b = idx[k + 1], c = idx[k + 2];
      const e1x = vx[b] - vx[a], e1y = vy[b] - vy[a], e1z = vz[b] - vz[a];
      const e2x = vx[c] - vx[a], e2y = vy[c] - vy[a], e2z = vz[c] - vz[a];
      const cx = e1y * e2z - e1z * e2y, cy = e1z * e2x - e1x * e2z, cz = e1x * e2y - e1y * e2x;
      const twoA = Math.hypot(cx, cy, cz);
      if (twoA < 1e-6) continue;
      const key = triKey(a, b, c);
      if (filterSeen.has(key)) continue;
      filterSeen.add(key);

      const fnx = cx / twoA, fny = cy / twoA, fnz = cz / twoA;
      const md = Math.max(
        Math.abs(fnx * nxA[a] + fny * nyA[a] + fnz * nzA[a]),
        Math.abs(fnx * nxA[b] + fny * nyA[b] + fnz * nzA[b]),
        Math.abs(fnx * nxA[c] + fny * nyA[c] + fnz * nzA[c]),
      );
      const ndotMin = Math.min(
        nxA[a] * nxA[b] + nyA[a] * nyA[b] + nzA[a] * nzA[b],
        nxA[b] * nxA[c] + nyA[b] * nyA[c] + nzA[b] * nzA[c],
        nxA[a] * nxA[c] + nyA[a] * nyA[c] + nzA[a] * nzA[c],
      );
      const l01 = Math.hypot(e1x, e1y, e1z);
      const l02 = Math.hypot(e2x, e2y, e2z);
      const l12 = Math.hypot(vx[c] - vx[b], vy[c] - vy[b], vz[c] - vz[b]);
      const maxE = Math.max(l01, l02, l12);
      const spanM = maxE * scale, altM = (twoA / maxE) * scale;

      const c2x = e2y * fnz - e2z * fny, c2y = e2z * fnx - e2x * fnz, c2z = e2x * fny - e2y * fnx;
      const n1x = fny * e1z - fnz * e1y, n1y = fnz * e1x - fnx * e1z, n1z = fnx * e1y - fny * e1x;
      const du1 = uvSrc[b * 2] - uvSrc[a * 2], dv1 = uvSrc[b * 2 + 1] - uvSrc[a * 2 + 1];
      const du2 = uvSrc[c * 2] - uvSrc[a * 2], dv2 = uvSrc[c * 2 + 1] - uvSrc[a * 2 + 1];
      const gux = (du1 * c2x + du2 * n1x) / twoA, guy = (du1 * c2y + du2 * n1y) / twoA, guz = (du1 * c2z + du2 * n1z) / twoA;
      const gvx = (dv1 * c2x + dv2 * n1x) / twoA, gvy = (dv1 * c2y + dv2 * n1y) / twoA, gvz = (dv1 * c2z + dv2 * n1z) / twoA;
      const gu = Math.hypot(gux, guy, guz), gv = Math.hypot(gvx, gvy, gvz);
      const uvArea = Math.abs(du1 * dv2 - du2 * dv1);
      const sigmaMin = (uvArea / twoA) / Math.max(gu, gv, 1e-6);

      if ((uvArea < 1e-5 && md < 0.30) ||
          (spanM > 20.0 && md < 0.25) ||
          (spanM > 20.0 && md < 0.48 && sigmaMin < baseRate * 0.45) ||
          (spanM > 14.0 && md < 0.28 && sigmaMin < baseRate * 0.20) ||
          (spanM > 10.0 && ndotMin < -0.60 && sigmaMin < baseRate * 0.45) ||
          (spanM > 6.0 && md < 0.12 && altM > 0.4) ||
          (spanM > 2.0 && ndotMin < -0.52 && md < 0.48)) {
        continue;
      }

      // Ters sarım üçgenleri vertex normalleriyle hizala
      const anX = nrm[a * 3] + nrm[b * 3] + nrm[c * 3];
      const anY = nrm[a * 3 + 1] + nrm[b * 3 + 1] + nrm[c * 3 + 1];
      const anZ = nrm[a * 3 + 2] + nrm[b * 3 + 2] + nrm[c * 3 + 2];
      if (cx * anX + cy * anY + cz * anZ < -1e-4) { const tmp = b; b = c; c = tmp; }

      // Barkod ve 1D çizgi UV düzeltmesi: tek eksen çöktüyse dik eksene projekte et; her iki eksen paralel/çökmüşse dünya hizalı kutu projeksiyonu
      if (spanM > 1.8 && altM > 0.25 && sigmaMin < baseRate * 0.24) {
        const collinear1D = (uvArea / twoA) < Math.max(gu * gv * 0.22, 1e-5);
        const uBad = collinear1D || gu < baseRate * 0.24;
        const vBad = collinear1D || gv < baseRate * 0.24;
        let ux = 0, uy = 0, uz = 0, vdx = 0, vdy = 0, vdz = 0;
        let uRate = baseRate, vRate = baseRate;
        const uAnchor = uvSrc[a * 2], vAnchor = uvSrc[a * 2 + 1];
        if (!vBad && gv > 1e-4) {
          const vgX = gvx / gv, vgY = gvy / gv, vgZ = gvz / gv;
          ux = fny * vgZ - fnz * vgY; uy = fnz * vgX - fnx * vgZ; uz = fnx * vgY - fny * vgX;
          const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
          uRate = Math.max(baseRate, Math.min(0.26 * scale, gv * 0.9));
        } else if (!uBad && gu > 1e-4) {
          const ugX = gux / gu, ugY = guy / gu, ugZ = guz / gu;
          vdx = fny * ugZ - fnz * ugY; vdy = fnz * ugX - fnx * ugZ; vdz = fnx * ugY - fny * ugX;
          const vl = Math.hypot(vdx, vdy, vdz) || 1; vdx /= vl; vdy /= vl; vdz /= vl;
          vRate = Math.max(baseRate, Math.min(0.26 * scale, gu * 0.9));
        } else {
          if (Math.abs(fny) > 0.72) {
            ux = 1 - fnx * fnx; uy = -fnx * fny; uz = -fnx * fnz;
            const ul = Math.hypot(ux, uy, uz);
            if (ul > 1e-4) { ux /= ul; uy /= ul; uz /= ul; } else { ux = 1; uy = 0; uz = 0; }
            vdx = fny * uz - fnz * uy; vdy = fnz * ux - fnx * uz; vdz = fnx * uy - fny * ux;
          } else {
            vdx = -fny * fnx; vdy = 1 - fny * fny; vdz = -fny * fnz;
            const vl = Math.hypot(vdx, vdy, vdz) || 1; vdx /= vl; vdy /= vl; vdz /= vl;
            ux = vdy * fnz - vdz * fny; uy = vdz * fnx - vdx * fnz; uz = vdx * fny - vdy * fnx;
          }
        }
        const uHasOfs = uAnchor > 0.02 && uAnchor < 0.98;
        const vHasOfs = vAnchor > 0.02 && vAnchor < 0.98;
        const baseU = uHasOfs ? uAnchor : 0, baseV = vHasOfs ? vAnchor : 0;
        const baseVert = n + (extraPos.length / 3);
        const triVerts = [a, b, c];
        for (let t = 0; t < 3; t++) {
          const vi = triVerts[t];
          extraPos.push(pos[vi * 3], pos[vi * 3 + 1], pos[vi * 3 + 2]);
          extraNrm.push(nrm[vi * 3], nrm[vi * 3 + 1], nrm[vi * 3 + 2]);
          const pxU = uHasOfs ? vx[vi] - vx[a] : vx[vi], pyU = uHasOfs ? vy[vi] - vy[a] : vy[vi], pzU = uHasOfs ? vz[vi] - vz[a] : vz[vi];
          const pxV = vHasOfs ? vx[vi] - vx[a] : vx[vi], pyV = vHasOfs ? vy[vi] - vy[a] : vy[vi], pzV = vHasOfs ? vz[vi] - vz[a] : vz[vi];
          const nu = uBad ? baseU + (pxU * ux + pyU * uy + pzU * uz) * uRate : uvSrc[vi * 2];
          const nv = vBad ? baseV + (pxV * vdx + pyV * vdy + pzV * vdz) * vRate : uvSrc[vi * 2 + 1];
          extraUv.push(nu, nv);
        }
        outIdx.push(baseVert, baseVert + 1, baseVert + 2);
        continue;
      }

      outIdx.push(a, b, c);
    }

    const totalV = n + (extraPos.length / 3);
    let outPos = pos, outNrm = nrm, outUv = uvSrc;
    if (extraPos.length) {
      outPos = new Int16Array(totalV * 3); outPos.set(pos); outPos.set(extraPos, n * 3);
      outNrm = new Int8Array(totalV * 3); outNrm.set(nrm); outNrm.set(extraNrm, n * 3);
      outUv = new Float32Array(totalV * 2); outUv.set(uvSrc); outUv.set(extraUv, n * 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(outPos, 3, true));
    g.setAttribute('normal', new THREE.BufferAttribute(outNrm, 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(outUv, 2));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(outIdx), 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  };

  // konum int16 (örnek matrisine katlanmış ölçek/öteleme), normal int8, uv float
  const geos = meta.meshes.map((m, mi) => buildRepairedGeo(m, meshScales[mi] || 1));

  const windUniform = { value: 0 }, shineUniform = { value: 0 };
  const group = new THREE.Group(); group.name = 'objects';
  const batches = [], flipbooks = [], stoneSpheres = [], stoneBatches = [];
  let stoneTex = textures.find((t) => /obj_centa_wall\.dxt/i.test(t?.name || '')) || textures.find((t) => /castle wall_01|mora_wall_01|stone/i.test(t?.name || '')) || null;
  const tmp = new THREE.Vector3();
  for (const gm of meta.groups) {
    if (gm.tex < 0 && meta.meshes[gm.mesh].n <= 8) continue;   // dokusuz küçük yardımcı mesh (zz_fx işaretçileri): oyunda çizilmez
    const map = gm.tex >= 0 ? textures[gm.tex] : null;
    const texMeta = gm.tex >= 0 ? meta.textures[gm.tex] : null;
    const f = gm.flags;
    const color = new THREE.Color().setRGB(Math.min(1, gm.diffuse[0]), Math.min(1, gm.diffuse[1]), Math.min(1, gm.diffuse[2]), THREE.SRGBColorSpace);
    const params = { map, color, side: THREE.DoubleSide, fog: !(f & RF.NOFOG) };
    let isCutout = false;
    if (f & RF.ALPHA) {
      const cutout = texMeta?.alpha && gm.src === 5 && gm.dst === 6 && !(f & RF.NOZWRITE);
      if (cutout || (texMeta?.alpha && /tree|leap|leaf|branch|bush|grass|fern|pine|fence|rail|ivy|vine|flag|banner|curtain|wall/i.test(texMeta.name || ''))) {
        isCutout = true;
        params.transparent = false; params.depthWrite = true; params.alphaTest = 0.42;
        params.alphaToCoverage = !!renderer?.capabilities?.samples;
      } else {
        params.transparent = true; params.depthWrite = false;
        if (!(f & RF.DOUBLE)) params.side = THREE.DoubleSide;
        const src = BLEND[gm.src], dst = BLEND[gm.dst];
        if (gm.src === 5 && gm.dst === 6) params.blending = THREE.NormalBlending;
        else if (src !== undefined && dst !== undefined) { params.blending = THREE.CustomBlending; params.blendSrc = src; params.blendDst = dst; }
      }
    } else if (texMeta?.alpha) {
      isCutout = true;
      params.alphaTest = 0.38;
      params.alphaToCoverage = !!renderer?.capabilities?.samples;
    }
    const mat = f & RF.NOLIGHT ? new THREE.MeshBasicMaterial(params) : new THREE.MeshLambertMaterial(params);
    if (f & RF.WINDY) addWind(mat, windUniform);
    const isFoliage = isCutout && ((f & RF.WINDY) || /tree|leap|leaf|branch|bush|grass|fern|pine|ip1415|ip07810|ip18|ip19/i.test(texMeta?.name || ''));
    if (isFoliage && !(f & RF.NOLIGHT)) wrapFoliage(mat);
    if (texMeta?.alpha && !params.transparent) unpremultiply(mat);
    // KO maden kristalleri (obj_04el_mineral01/02, doku obj_04el_guard_a002): kristal yavaşça parlayıp söner, yüzeyinde ışık süzülür
    if (/^obj_04el_guard_a002\.dxt$/.test(texMeta?.name || '')) addShine(mat, shineUniform);

    // canlı doku dizisi (CN3SPart m_TexRefs + m_fTexFPS): Moradon örsünün (obj_co_itemup) dönen yeşil büyü halkası
    const fb = /^(item_sb|item_table)0000\.dxt$/.exec(texMeta?.name || '');
    if (fb) flipbooks.push({ mat, frames: loadFrames(fb[1], fb[1] === 'item_sb' ? 5 : 10), fps: 8 });
    // ulus kapılarının ateş / büyü dizileri (Ardream bind point'leri, El Morad transgate): KO doku dizisi, kendi karesinden başlar
    const kf = /^(el_bindpoint01_fire|ka_bindpoint01_fire|el_transgate01_fire)(\d\d)\.dxt$/.exec(texMeta?.name || '');
    if (kf) { const n = KAPI_KARE[kf[1]]; flipbooks.push({ mat, frames: kapiKareleri(kf[1], n), fps: 12, bas: Number(kf[2]) % n }); }
    const [off, count] = gm.inst;
    const all = new Float32Array(instBuf, off, count * 16);
    const mesh = new THREE.InstancedMesh(geos[gm.mesh], mat, count);
    mesh.instanceMatrix.array.set(all);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    if (f & RF.ALPHA) mesh.renderOrder = 1;
    group.add(mesh);
    // örnek merkezleri ve yarıçapları (mesafe kırpma için)
    // (merkez = örnek matrisiyle dönüştürülmüş geometri küre merkezi, yarıçap = geometri yarıçapı × en büyük ölçek)
    const cr = new Float32Array(count * 4);
    const g0 = geos[gm.mesh]; if (!g0.boundingSphere) g0.computeBoundingSphere();
    const gc = g0.boundingSphere.center, gr = g0.boundingSphere.radius;
    let maxR = 0;
    for (let j = 0; j < count; j++) {
      const o = j * 16;
      tmp.set(all[o], all[o + 1], all[o + 2]); const sx = tmp.length();
      tmp.set(all[o + 4], all[o + 5], all[o + 6]); const sy = tmp.length();
      tmp.set(all[o + 8], all[o + 9], all[o + 10]); const sz = tmp.length();
      cr[j * 4] = all[o + 12] + all[o] * gc.x + all[o + 4] * gc.y + all[o + 8] * gc.z;
      cr[j * 4 + 1] = all[o + 13] + all[o + 1] * gc.x + all[o + 5] * gc.y + all[o + 9] * gc.z;
      cr[j * 4 + 2] = all[o + 14] + all[o + 2] * gc.x + all[o + 6] * gc.y + all[o + 10] * gc.z;
      const rad = gr * Math.max(sx, sy, sz);
      cr[j * 4 + 3] = rad;
      if (rad > maxR) maxR = rad;
    }
    if (maxR >= 6 || count <= 32) mesh.frustumCulled = false;
    batches.push({ mesh, all, cr, count });
    if (/centa_wall|castle wall|mora_wall|stair|bridge/i.test(texMeta?.name || '')) {
      for (let j = 0; j < count; j++) stoneSpheres.push(cr[j * 4], cr[j * 4 + 1], cr[j * 4 + 2], cr[j * 4 + 3] + 2.5);
    }
    if (/centa_wall|castle wall|mora_wall|stair|bridge|mora_cotton/i.test(texMeta?.name || '')) {
      stoneBatches.push({ geo: g0, all, count });
    }
  }

  // Görüş mesafesi dışındaki örnekleri çizme (orijinal: CN3ShapeMgr görünür hücre listesi).
  // Kamera 16 m'den fazla yer değiştirince yeniden hesaplanır.
  const last = new THREE.Vector3(1e9, 0, 0);
  const cull = (camLocal, dist, far = dist) => {
    if (last.distanceToSquared(camLocal) < 64) return;
    last.copy(camLocal);
    let vis = 0;
    for (const b of batches) {
      const arr = b.mesh.instanceMatrix.array; let n = 0;
      for (let j = 0; j < b.count; j++) {
        const r = b.cr[j * 4 + 3], dx = b.cr[j * 4] - camLocal.x, dz = b.cr[j * 4 + 2] - camLocal.z;
        const lim = (r >= 4 ? far : Math.min(far, Math.max(220, r * 95))) + r + 32;
        if (dx * dx + dz * dz > lim * lim) continue;
        // her zaman kopyala: önceki kırpmada dizi sıkıştırıldıysa arr[j] artık j. örnek değildir (eskiden n === j iken atlanıyordu →
        // oyuncu yürüdükçe lamba direkleri, kapı direkleri, çitler gibi örnekler yanlış/eksik çiziliyordu)
        if (b.sik || n !== j) arr.set(b.all.subarray(j * 16, j * 16 + 16), n * 16);
        n++;
      }
      if (n !== b.mesh.count || n !== b.count || b.sik) {
        b.sik = n !== b.count;   // dizi sıkıştırıldı mı (bir sonraki kırpmada tam kopya gerekir)
        b.mesh.count = n; b.mesh.visible = n > 0;
        if (n) { b.mesh.instanceMatrix.needsUpdate = true; b.mesh.computeBoundingSphere(); }
      }
      vis += n;
    }
    group.userData.stats.visible = vis;
  };

  group.userData.tick = (t, wind = true) => {
    if (wind) windUniform.value = t;
    shineUniform.value = t;
    for (const f of flipbooks) { const k = f.frames[(Math.floor(t * f.fps) + (f.bas || 0)) % f.frames.length]; if (k?.image && f.mat.map !== k) { f.mat.map = k; } }
  };
  group.userData.cull = cull;
  group.userData.collision = meta.collision;
  group.userData._stoneTex = stoneTex;
  group.userData._stoneSpheres = new Float32Array(stoneSpheres);
  group.userData._stoneBatches = stoneBatches;
  group.userData.stats = { groups: meta.groups.length, parts: meta.parts, shapes: meta.shapes, s3tc, textures: textures.length };
  return group;
}

/** Çökmüş CN3PMesh merdiven, köprü ve kale duvarı deliklerini collision.bin'deki sağlam taş geometriyle arkadan kapatır. */
export function buildCollisionMasonry(colFloat32, objs) {
  const spheres = objs?.userData?._stoneSpheres;
  const stoneTex = objs?.userData?._stoneTex;
  if (!colFloat32?.length || !spheres?.length || !stoneTex) return null;
  // Küçük basamak/merdiven köşeleri: büyük yatay avlu yamalarının merdiven boşluklarını örtmesini engelle
  const stairPts = [];
  for (let i = 0; i < colFloat32.length; i += 9) {
    const x0 = colFloat32[i], y0 = colFloat32[i + 1], z0 = colFloat32[i + 2];
    const x1 = colFloat32[i + 3], y1 = colFloat32[i + 4], z1 = colFloat32[i + 5];
    const x2 = colFloat32[i + 6], y2 = colFloat32[i + 7], z2 = colFloat32[i + 8];
    if (Math.min(y0, y1, y2) <= 8.0 || Math.max(y0, y1, y2) >= 15.0) continue;
    if (Math.abs(y0 - y1) + Math.abs(y1 - y2) <= 0.5) continue;
    const me = Math.max(Math.hypot(x1 - x0, y1 - y0, z1 - z0), Math.hypot(x2 - x0, y2 - y0, z2 - z0), Math.hypot(x2 - x1, y2 - y1, z2 - z1));
    if (me < 20) stairPts.push(x0, y0, z0, x1, y1, z1, x2, y2, z2, (x0 + x1 + x2) / 3, (y0 + y1 + y2) / 3, (z0 + z1 + z2) / 3);
  }
  const ptInTriXZ = (px, pz, x0, z0, x1, z1, x2, z2) => {
    const d = (x1 - x0) * (z2 - z0) - (x2 - x0) * (z1 - z0);
    if (Math.abs(d) < 1e-6) return false;
    const u = ((x1 - px) * (z2 - pz) - (x2 - px) * (z1 - pz)) / d;
    const v = ((x2 - px) * (z0 - pz) - (x0 - px) * (z2 - pz)) / d;
    return u >= -0.02 && v >= -0.02 && u + v <= 1.02;
  };
  // Görünür eğimli taş/merdiven korkuluğu grid'i: 0.3m+ yüksekteki görünmez çarpışma korkuluklarını hariç tut
  const VIS_CELL = 8, visGrid = new Map();
  for (const sb of (objs.userData._stoneBatches || [])) {
    const gPos = sb.geo.getAttribute('position'), gIdx = sb.geo.getIndex();
    if (!gPos || !gIdx) continue;
    const arr = gIdx.array;
    for (let j = 0; j < sb.count; j++) {
      const m0 = sb.all[j * 16], m1 = sb.all[j * 16 + 1], m2 = sb.all[j * 16 + 2];
      const m4 = sb.all[j * 16 + 4], m5 = sb.all[j * 16 + 5], m6 = sb.all[j * 16 + 6];
      const m8 = sb.all[j * 16 + 8], m9 = sb.all[j * 16 + 9], m10 = sb.all[j * 16 + 10];
      const m12 = sb.all[j * 16 + 12], m13 = sb.all[j * 16 + 13], m14 = sb.all[j * 16 + 14];
      for (let t = 0; t < arr.length; t += 3) {
        const a = arr[t], b = arr[t + 1], c = arr[t + 2];
        const ax = gPos.getX(a), ay = gPos.getY(a), az = gPos.getZ(a);
        const bx = gPos.getX(b), by = gPos.getY(b), bz = gPos.getZ(b);
        const cxv = gPos.getX(c), cyv = gPos.getY(c), czv = gPos.getZ(c);
        const x0 = m0 * ax + m4 * ay + m8 * az + m12, y0 = m1 * ax + m5 * ay + m9 * az + m13, z0 = m2 * ax + m6 * ay + m10 * az + m14;
        const x1 = m0 * bx + m4 * by + m8 * bz + m12, y1 = m1 * bx + m5 * by + m9 * bz + m13, z1 = m2 * bx + m6 * by + m10 * bz + m14;
        const x2 = m0 * cxv + m4 * cyv + m8 * czv + m12, y2 = m1 * cxv + m5 * cyv + m9 * czv + m13, z2 = m2 * cxv + m6 * cyv + m10 * czv + m14;
        const ny = Math.abs(((z1 - z0) * (x2 - x0) - (x1 - x0) * (z2 - z0)) / (Math.hypot((y1 - y0) * (z2 - z0) - (z1 - z0) * (y2 - y0), (z1 - z0) * (x2 - x0) - (x1 - x0) * (z2 - z0), (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0)) || 1));
        if (ny < 0.35 || ny > 0.96) continue;
        const cx0 = Math.max(0, Math.floor(Math.min(x0, x1, x2) / VIS_CELL)), cx1 = Math.min(256, Math.floor(Math.max(x0, x1, x2) / VIS_CELL));
        const cz0 = Math.max(0, Math.floor(Math.min(z0, z1, z2) / VIS_CELL)), cz1 = Math.min(256, Math.floor(Math.max(z0, z1, z2) / VIS_CELL));
        if (cx1 - cx0 > 8 || cz1 - cz0 > 8) continue;
        const tri = [x0, y0, z0, x1, y1, z1, x2, y2, z2];
        for (let gx = cx0; gx <= cx1; gx++) for (let gz = cz0; gz <= cz1; gz++) {
          const k = gx * 512 + gz; let cell = visGrid.get(k); if (!cell) visGrid.set(k, (cell = [])); cell.push(tri);
        }
      }
    }
  }
  const isAboveVisualSlope = (px, py, pz) => {
    const cell = visGrid.get(Math.floor(px / VIS_CELL) * 512 + Math.floor(pz / VIS_CELL));
    if (!cell) return false;
    let best = null, bestD = 1.5;
    for (let i = 0; i < cell.length; i++) {
      const t = cell[i], d = (t[3] - t[0]) * (t[8] - t[2]) - (t[6] - t[0]) * (t[5] - t[2]);
      if (Math.abs(d) < 1e-6) continue;
      const u = ((t[3] - px) * (t[8] - pz) - (t[6] - px) * (t[5] - pz)) / d;
      const v = ((t[6] - px) * (t[2] - pz) - (t[0] - px) * (t[8] - pz)) / d;
      if (u >= -0.12 && v >= -0.12 && u + v <= 1.12) {
        const vy = u * t[1] + v * t[4] + (1 - u - v) * t[7];
        const diff = Math.abs(vy - py);
        if (diff < bestD) { bestD = diff; best = vy; }
      }
    }
    return best !== null && py - best > 0.28;
  };
  const pos = [], nrm = [], uv = [];
  for (let i = 0; i < colFloat32.length; i += 9) {
    const x0 = colFloat32[i], y0 = colFloat32[i + 1], z0 = colFloat32[i + 2];
    const x1 = colFloat32[i + 3], y1 = colFloat32[i + 4], z1 = colFloat32[i + 5];
    const x2 = colFloat32[i + 6], y2 = colFloat32[i + 7], z2 = colFloat32[i + 8];
    if (Math.abs(y0) > 150 || Math.abs(y1) > 150 || Math.abs(y2) > 150) continue;
    const e1x = x1 - x0, e1y = y1 - y0, e1z = z1 - z0;
    const e2x = x2 - x0, e2y = y2 - y0, e2z = z2 - z0;
    const cx = e1y * e2z - e1z * e2y, cy = e1z * e2x - e1x * e2z, cz = e1x * e2y - e1y * e2x;
    const cl = Math.hypot(cx, cy, cz);
    if (cl < 1e-4) continue;
    const maxE = Math.max(Math.hypot(e1x, e1y, e1z), Math.hypot(e2x, e2y, e2z), Math.hypot(x2 - x1, y2 - y1, z2 - z1));
    if (maxE > 105) continue;
    const mx = (x0 + x1 + x2) / 3, my = (y0 + y1 + y2) / 3, mz = (z0 + z1 + z2) / 3;
    let hitStone = false;
    for (let s = 0; s < spheres.length; s += 4) {
      const dx = mx - spheres[s], dy = my - spheres[s + 1], dz = mz - spheres[s + 2], r = spheres[s + 3];
      if (dx * dx + dy * dy + dz * dz <= r * r) { hitStone = true; break; }
    }
    if (!hitStone) continue;
    if (maxE < 25 && (isAboveVisualSlope(mx, my, mz) || isAboveVisualSlope(x0, y0, z0) || isAboveVisualSlope(x1, y1, z1) || isAboveVisualSlope(x2, y2, z2))) continue;
    let nx = cx / cl, ny = cy / cl, nz = cz / cl;
    const isFlat = Math.abs(ny) > 0.68;
    if (isFlat && maxE > 36) {
      let cutsStair = false;
      for (let k = 0; k < stairPts.length; k += 3) {
        if (stairPts[k + 1] < my - 1.5 && stairPts[k + 1] > my - 6.0 && ptInTriXZ(stairPts[k], stairPts[k + 2], x0, z0, x1, z1, x2, z2)) { cutsStair = true; break; }
      }
      if (cutsStair) continue;
    }
    const ofs = 0.045;
    const ox = isFlat ? 0 : -nx * ofs;
    const oy = isFlat ? -0.18 : -ny * ofs;
    const oz = isFlat ? 0 : -nz * ofs;
    const hl = Math.hypot(nx, nz) || 1;
    const hx = -nz / hl, hz = nx / hl;
    const pts = [[x0 + ox, y0 + oy, z0 + oz], [x1 + ox, y1 + oy, z1 + oz], [x2 + ox, y2 + oy, z2 + oz]];
    for (let k = 0; k < 3; k++) {
      const px = pts[k][0], py = pts[k][1], pz = pts[k][2];
      pos.push(px, py, pz);
      nrm.push(nx, ny, nz);
      if (isFlat) uv.push(px * 0.11, pz * 0.11);
      else uv.push((px * hx + pz * hz) * 0.11, py * 0.11);
    }
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  const mat = new THREE.MeshLambertMaterial({
    map: stoneTex,
    color: 0xd0d0d0,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 4,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'collision_masonry';
  mesh.frustumCulled = false;
  return mesh;
}

const loader = new THREE.TextureLoader();
const KAPI_KARE = { el_bindpoint01_fire: 17, ka_bindpoint01_fire: 16, el_transgate01_fire: 15 };
const kapiOnbellek = new Map();
export function kapiKareleri(ad, n) {
  if (!kapiOnbellek.has(ad)) kapiOnbellek.set(ad, Array.from({ length: n }, (_, i) => {
    const t = loader.load(`./assets/kapi/${ad}${String(i).padStart(2, '0')}.webp`);
    t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }));
  return kapiOnbellek.get(ad);
}
export function loadFrames(ad, n) {
  return Array.from({ length: n }, (_, i) => {
    const t = loader.load(`./assets/itemup/${ad}${String(i).padStart(4, '0')}.png`);
    t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  });
}

function concat(bufs) {
  const out = new Uint8Array(bufs.reduce((a, b) => a + b.byteLength, 0)); let o = 0;
  for (const b of bufs) { out.set(new Uint8Array(b), o); o += b.byteLength; }
  return out.buffer;
}

function shaderTag(mat, tag) {
  mat.userData._st = (mat.userData._st || '') + tag;
  mat.customProgramCacheKey = () => mat.userData._st;
}

// DXT1/DXT3 saydam kenarlarda siyah texel kanamasını temizler
function unpremultiply(mat) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      #ifdef USE_MAP
        diffuseColor.rgb = min(vec3(1.0), diffuseColor.rgb / max(sampledDiffuseColor.a, 0.25));
      #endif`);
  };
  shaderTag(mat, 'unpremul|');
}

// Ağaç / yaprak / çim alt yüzlerinin kapkaranlık kalmasını önler (yumuşak alt-yüzey ışık sarmalama)
function wrapFoliage(mat) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <lights_lambert_fragment>',
      `#include <lights_lambert_fragment>
      reflectedLight.indirectDiffuse = max(reflectedLight.indirectDiffuse, diffuseColor.rgb * 0.42);`,
    );
  };
  shaderTag(mat, 'foliage|');
}

export function addShine(mat, uTime) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uShineTime = uTime;
    sh.vertexShader = 'uniform float uShineTime;\nvarying float vShinePh;\nvarying float vShineY;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vShinePh = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
      #else
        vShinePh = 0.0;
      #endif
      vShineY = position.y;`);
    sh.fragmentShader = 'uniform float uShineTime;\nvarying float vShinePh;\nvarying float vShineY;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      float nabiz = 0.5 + 0.5 * sin(uShineTime * 1.8 + vShinePh);                       // yavaş parlayıp sönme
      float bant = fract(vShineY * 0.35 - uShineTime * 0.25 + vShinePh * 0.1);          // yukarı süzülen ışık şeridi
      float parilti = smoothstep(0.0, 0.08, bant) * (1.0 - smoothstep(0.08, 0.2, bant));
      outgoingLight = outgoingLight * (0.8 + 0.45 * nabiz) + vec3(0.45, 0.8, 1.0) * parilti * 0.35;
      #include <opaque_fragment>`);
  };
  shaderTag(mat, 'kristal|');
}

export function addWind(mat, uTime) {
  mat.userData.wind = true;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uWindTime = uTime;
    sh.vertexShader = 'uniform float uWindTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.07;
      #else
        float ph = 0.0;
      #endif
      float sway = max(position.y, 0.0) * 0.015;
      transformed.x += sin(uWindTime * 1.7 + ph) * sway;
      transformed.z += cos(uWindTime * 1.3 + ph) * sway * 0.6;`);
  };
  shaderTag(mat, 'wind|');
}
